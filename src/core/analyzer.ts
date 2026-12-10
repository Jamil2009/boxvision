import { ARM, LM } from './landmarks';
import { OneEuroFilter, OneEuroFilter3, type OneEuroParams } from './oneEuroFilter';
import {
  DEFAULT_PUNCH_CONFIG,
  PunchDetector,
  type DetectedPunch,
  type PunchDetectorConfig,
} from './punchDetector';
import type {
  ArmReading,
  GuardDropEvent,
  HandRole,
  ImageLandmark,
  PoseFrame,
  PunchEvent,
  Side,
  Stance,
  Vec3,
} from './types';
import { angleDeg, distance, length, scale, sub } from './vec';

export interface AnalyzerConfig {
  stance: Stance;
  punch: PunchDetectorConfig;
  /** A hand must stay below the guard line this long to count as a dropped guard, ms. */
  guardGraceMs: number;
  /** …and back above it this long for the drop to end, ms. */
  guardRecoverMs: number;
  /**
   * Height of the guard line between mouth (0) and shoulder line (1), in image space.
   * The wrist sits at the base of the glove, so a correct guard keeps it around the jaw.
   */
  guardLineRatio: number;
  /**
   * Chest line between shoulders (0) and hips (1), in image space. A punch must start with
   * the wrist above it.
   */
  chestLineRatio: number;
  /** Face and hip landmarks below this visibility are treated as not tracked. */
  minVisibility: number;
  /**
   * Arm landmarks need less: the model's confidence drops to 0.3–0.4 whenever the arms cross,
   * which is exactly when punches are thrown. Measured on labelled clips.
   */
  minArmVisibility: number;
  /**
   * How far outside the frame a landmark may sit and still count, in normalised units.
   * MediaPipe extrapolates body parts beyond the edge; those guesses are not measurements.
   */
  frameMargin: number;
  /** A gap between frames longer than this resets all motion state, ms. */
  maxGapMs: number;
  /** Extension is averaged over this window to remove single-frame jitter, ms. */
  smoothingMs: number;
  /**
   * Punches from the two hands closer than this are one punch seen twice (the other arm
   * moves too, or the model swaps arms); the more pronounced one is kept, ms.
   */
  dedupeWindowMs: number;
}

export const DEFAULT_ANALYZER_CONFIG: AnalyzerConfig = {
  stance: 'orthodox',
  punch: DEFAULT_PUNCH_CONFIG,
  guardGraceMs: 500,
  guardRecoverMs: 150,
  guardLineRatio: 0.75,
  chestLineRatio: 0.55,
  minVisibility: 0.5,
  minArmVisibility: 0.3,
  frameMargin: 0.02,
  maxGapMs: 250,
  smoothingMs: 70,
  dedupeWindowMs: 100,
};

/** A landmark is usable when the model is confident and it lies inside the frame. */
export function isReliable(
  p: ImageLandmark | undefined,
  config: Pick<AnalyzerConfig, 'minVisibility' | 'frameMargin'>,
  minVisibility = config.minVisibility,
): boolean {
  if (!p || p.visibility < minVisibility) return false;
  const m = config.frameMargin;
  return p.x >= -m && p.x <= 1 + m && p.y >= -m && p.y <= 1 + m;
}

/** What the HUD should tell the athlete about how they're framed. */
export type TrackingQuality = 'none' | 'good' | 'partial' | 'faceHidden';

/**
 * Tuned for world coordinates in metres. A punch's hand path lasts ~150 ms, so its energy
 * sits around 3–7 Hz: at 3 m/s the cutoff must open to >10 Hz or the speed peak is
 * flattened (measured: −30 % with beta 0.6). At rest, 3–4 mm jitter keeps it near 2–3 Hz.
 */
const WORLD_FILTER: OneEuroParams = { minCutoff: 1.2, beta: 4, dCutoff: 2 };
/** Normalised image coordinates move ~3× less per second than metres do. */
const IMAGE_FILTER: OneEuroParams = { minCutoff: 1.0, beta: 2.0, dCutoff: 1.0 };
/** How quickly the "longest the arm has looked" reference forgets, seconds. */
const ARM_REFERENCE_DECAY_S = 20;

export interface FrameResult {
  punches: PunchEvent[];
  guardDrops: GuardDropEvent[];
  arms: Record<Side, ArmReading>;
  quality: TrackingQuality;
}

export function roleOf(side: Side, stance: Stance): HandRole {
  const lead: Side = stance === 'orthodox' ? 'left' : 'right';
  return side === lead ? 'lead' : 'rear';
}

const UNTRACKED: ArmReading = { extension: 0, speed: 0, guardDown: false, tracked: false };

/** Image-space distance, corrected for the frame's aspect ratio. */
const dist2 = (a: ImageLandmark, b: ImageLandmark, aspect: number): number =>
  Math.hypot((a.x - b.x) * aspect, a.y - b.y);

/** Elbow angle in the image plane, degrees. */
function angle2(s: ImageLandmark, e: ImageLandmark, w: ImageLandmark, aspect: number): number {
  const flat = (p: ImageLandmark): Vec3 => ({ x: p.x * aspect, y: p.y, z: 0 });
  return angleDeg(flat(s), flat(e), flat(w));
}

/** Average shoulder-to-hip length in the image, the body's own ruler; null without hips. */
function torsoLength(frame: PoseFrame, aspect: number, config: AnalyzerConfig): number | null {
  const im = frame.image;
  const sL = im[LM.leftShoulder];
  const sR = im[LM.rightShoulder];
  const hL = im[LM.leftHip];
  const hR = im[LM.rightHip];
  if (!sL || !sR || !hL || !hR) return null;
  if (!isReliable(hL, config) || !isReliable(hR, config)) return null;
  return (dist2(sL, hL, aspect) + dist2(sR, hR, aspect)) / 2 || null;
}

class ArmTracker {
  readonly detector: PunchDetector;
  private readonly shoulder = new OneEuroFilter3(WORLD_FILTER);
  private readonly elbow = new OneEuroFilter3(WORLD_FILTER);
  private readonly wrist = new OneEuroFilter3(WORLD_FILTER);
  private readonly wristImageY = new OneEuroFilter(IMAGE_FILTER);
  private prevRel: Vec3 | null = null;
  /** Longest this arm has looked in the image (in torso lengths): "fully in the image plane". */
  private armReference = 0;
  private lastTorso: number | null = null;
  private recentExtension: { t: number; ext: number }[] = [];

  private belowSince: number | null = null;
  private aboveSince: number | null = null;
  private inDrop = false;
  /** Recent "was the hand above chest level?" samples; null when the hips aren't visible. */
  private handsUp: { t: number; up: boolean | null }[] = [];

  constructor(punch: PunchDetectorConfig) {
    this.detector = new PunchDetector(punch);
  }

  /** Clears motion state; the arm-length reference survives short tracking gaps. */
  reset(): void {
    this.detector.reset();
    this.shoulder.reset();
    this.elbow.reset();
    this.wrist.reset();
    this.wristImageY.reset();
    this.prevRel = null;
    this.recentExtension = [];
    this.belowSince = null;
    this.aboveSince = null;
    this.inDrop = false;
    this.handsUp = [];
  }

  /** Returns the arm reading, plus a punch and/or the start time of a guard drop if one occurred. */
  update(
    frame: PoseFrame,
    side: Side,
    dtSec: number,
    config: AnalyzerConfig,
  ): { reading: ArmReading; punch: DetectedPunch | null; dropStartedAt: number | null } {
    const idx = ARM[side];
    const sI = frame.image[idx.shoulder];
    const eI = frame.image[idx.elbow];
    const wI = frame.image[idx.wrist];
    const sW = frame.world[idx.shoulder];
    const eW = frame.world[idx.elbow];
    const wW = frame.world[idx.wrist];
    const visible = [sI, eI, wI].every((p) => isReliable(p, config, config.minArmVisibility));
    if (!visible || !sI || !eI || !wI || !sW || !eW || !wW) {
      // A punch already at its peak still counts when the arm disappears behind the body.
      const punch = this.finishActive();
      this.reset();
      return { reading: UNTRACKED, punch, dropStartedAt: null };
    }

    const aspect = frame.aspect ?? 16 / 9;

    // Straightness in 3D (right when the arm points at the camera) and in the image (right
    // when it moves across the frame, where MediaPipe's depth guess is weakest).
    const ext3 = distance(sW, wW) / (distance(sW, eW) + distance(eW, wW) || 1);
    const ext2 = dist2(sI, wI, aspect) / (dist2(sI, eI, aspect) + dist2(eI, wI, aspect) || 1);
    const torso = torsoLength(frame, aspect, config) ?? this.lastTorso;
    let inPlane = 0;
    if (torso) {
      this.lastTorso = torso;
      const armLen2 = (dist2(sI, eI, aspect) + dist2(eI, wI, aspect)) / torso;
      this.armReference = Math.max(
        this.armReference * Math.exp(-dtSec / ARM_REFERENCE_DECAY_S),
        armLen2,
      );
      // 1 = the arm lies in the image plane; near 0 = it points at the lens (foreshortened).
      const foreshortening = armLen2 / (this.armReference || 1);
      inPlane = Math.min(1, Math.max(0, (foreshortening - 0.35) / 0.35));
    }
    const rawExtension = inPlane * ext2 + (1 - inPlane) * ext3;
    const elbowAngle = inPlane * angle2(sI, eI, wI, aspect) + (1 - inPlane) * angleDeg(sW, eW, wW);

    this.recentExtension.push({ t: frame.t, ext: rawExtension });
    while (
      this.recentExtension.length > 1 &&
      frame.t - (this.recentExtension[0]?.t ?? frame.t) > config.smoothingMs
    ) {
      this.recentExtension.shift();
    }
    const extension =
      this.recentExtension.reduce((sum, r) => sum + r.ext, 0) / this.recentExtension.length;

    // Speed comes from filtered metric coordinates; it is reported, not used as a gate.
    const s = this.shoulder.filter(sW, dtSec);
    const w = this.wrist.filter(wW, dtSec);
    this.elbow.filter(eW, dtSec);
    const rel = sub(w, s);
    const velocity =
      this.prevRel && dtSec > 0 ? scale(sub(rel, this.prevRel), 1 / dtSec) : { x: 0, y: 0, z: 0 };
    this.prevRel = rel;
    const speed = length(velocity);

    const wristY = this.wristImageY.filter(wI.y, dtSec);
    this.recordHandsUp(frame, wristY, config);

    let punch = this.detector.push({ t: frame.t, extension, velocity, speed, elbowAngle });
    // Punches are thrown from the guard. A fast arm swing that starts at belly height is a
    // gesture (reaching, waving, adjusting a glove), not a punch.
    if (punch && this.startedBelowChest(punch.t - punch.durationMs)) punch = null;
    // A punch legitimately takes the hand below the jaw (straights from the side, body shots);
    // the guard clock restarts once it is counted.
    if (punch) this.belowSince = null;

    const dropStartedAt = this.updateGuard(frame, wristY, config);

    return {
      reading: { extension, speed, guardDown: this.inDrop, tracked: true },
      punch,
      dropStartedAt,
    };
  }

  private recordHandsUp(frame: PoseFrame, wristY: number, config: AnalyzerConfig): void {
    const sL = frame.image[LM.leftShoulder];
    const sR = frame.image[LM.rightShoulder];
    const hL = frame.image[LM.leftHip];
    const hR = frame.image[LM.rightHip];
    let up: boolean | null = null;
    if (sL && sR && hL && hR && isReliable(hL, config) && isReliable(hR, config)) {
      const shoulderY = (sL.y + sR.y) / 2;
      const hipY = (hL.y + hR.y) / 2;
      up = wristY < shoulderY + config.chestLineRatio * (hipY - shoulderY);
    }
    this.handsUp.push({ t: frame.t, up });
    while (this.handsUp.length > 0 && frame.t - (this.handsUp[0]?.t ?? frame.t) > 1500) {
      this.handsUp.shift();
    }
  }

  /** Ends a punch in progress (arm lost, recording gap, round over) and returns it if valid. */
  finishActive(): DetectedPunch | null {
    const punch = this.detector.finish();
    return punch && !this.startedBelowChest(punch.t - punch.durationMs) ? punch : null;
  }

  /** True only when we know the hand was below chest level when the punch began. */
  private startedBelowChest(startT: number): boolean {
    let sample = this.handsUp[0];
    for (const h of this.handsUp) {
      if (h.t > startT) break;
      sample = h;
    }
    return sample?.up === false;
  }

  private updateGuard(frame: PoseFrame, wristY: number, config: AnalyzerConfig): number | null {
    const mouthL = frame.image[LM.mouthLeft];
    const mouthR = frame.image[LM.mouthRight];
    const shL = frame.image[LM.leftShoulder];
    const shR = frame.image[LM.rightShoulder];
    // Without a visible face there is no jaw line to measure the guard against.
    if (!shL || !shR || !mouthL || !mouthR) return null;
    if (!isReliable(mouthL, config) || !isReliable(mouthR, config)) return null;

    const mouthY = (mouthL.y + mouthR.y) / 2;
    const shoulderY = (shL.y + shR.y) / 2;
    const guardLine = mouthY + config.guardLineRatio * (shoulderY - mouthY);
    const below = wristY > guardLine;

    if (below) {
      this.aboveSince = null;
      this.belowSince ??= frame.t;
      // A hand passing low during a punch (an uppercut's dip) is not a dropped guard; one that
      // stays low past the grace period is, and the drop is timed from when it went down.
      if (
        !this.inDrop &&
        !this.detector.isActive &&
        frame.t - this.belowSince >= config.guardGraceMs
      ) {
        this.inDrop = true;
        return this.belowSince;
      }
    } else {
      this.belowSince = null;
      if (this.inDrop) {
        this.aboveSince ??= frame.t;
        if (frame.t - this.aboveSince >= config.guardRecoverMs) {
          this.inDrop = false;
          this.aboveSince = null;
        }
      }
    }
    return null;
  }
}

interface PendingPunch {
  side: Side;
  punch: DetectedPunch;
  /** undefined while still watching; see PunchEvent.returnMs. */
  returnMs?: number | null;
}

/**
 * The hand counts as back once the arm has undone this share of the punch's rise
 * (extension back to the guard, give or take). Coaches call a hand that hangs out after a punch
 * one of the most common beginner mistakes: it is how you get countered.
 */
export const RETURN_FRACTION = 0.6;
/** A hand not back this long after the peak "stayed out"; the punch is released anyway, ms. */
export const RETURN_LIMIT_MS = 700;

/**
 * How long a detected punch is held before it is reported, ms. A punch is finalised when its
 * arm starts retracting, up to ~200 ms after its peak; holding it this long lets a duplicate
 * from the other arm (same moment, smaller rise) be dropped instead of double-counted.
 */
/** Punches are held this long after their peak to merge two-arm duplicates, ms. */
export const RELEASE_DELAY_MS = 250;

/**
 * Turns a stream of pose frames into punch and guard events. Pure and synchronous:
 * the same frames always give the same events, which is what makes it unit-testable
 * and lets recorded sessions be re-analysed with new settings.
 */
export class SessionAnalyzer {
  private config: AnalyzerConfig;
  private readonly arms: Record<Side, ArmTracker>;
  private prevT: number | null = null;
  private nextPunchId = 1;
  private nextDropId = 1;
  private lastResult: FrameResult | null = null;
  private pending: PendingPunch[] = [];

  constructor(config: AnalyzerConfig = DEFAULT_ANALYZER_CONFIG) {
    this.config = config;
    this.arms = { left: new ArmTracker(config.punch), right: new ArmTracker(config.punch) };
  }

  setConfig(config: AnalyzerConfig): void {
    this.config = config;
    this.arms.left.detector.setConfig(config.punch);
    this.arms.right.detector.setConfig(config.punch);
  }

  /** Clears motion state. Event ids keep counting unless `resetIds` is set. */
  reset(resetIds = false): void {
    this.arms.left.reset();
    this.arms.right.reset();
    this.prevT = null;
    this.lastResult = null;
    this.pending = [];
    if (resetIds) {
      this.nextPunchId = 1;
      this.nextDropId = 1;
    }
  }

  /** Releases punches still held for de-duplication. Call at the end of a session. */
  flush(): PunchEvent[] {
    // A punch caught at full extension when the round stops or the recording jumps counts too.
    for (const side of ['left', 'right'] as const) {
      const punch = this.arms[side].finishActive();
      if (punch) this.hold(side, punch);
    }
    const out = this.pending.map((p) => this.toEvent(p));
    this.pending = [];
    return out;
  }

  push(frame: PoseFrame): FrameResult {
    // The same frame delivered twice (e.g. two video callbacks) carries no new motion.
    if (this.lastResult && frame.t === this.prevT) {
      return { ...this.lastResult, punches: [], guardDrops: [] };
    }
    const released: PunchEvent[] = [];
    if (
      this.prevT !== null &&
      (frame.t <= this.prevT || frame.t - this.prevT > this.config.maxGapMs)
    ) {
      released.push(...this.flush());
      this.reset();
    }
    const dtSec = this.prevT === null ? 0 : (frame.t - this.prevT) / 1000;
    this.prevT = frame.t;

    const result: FrameResult = {
      punches: released,
      guardDrops: [],
      arms: { left: UNTRACKED, right: UNTRACKED },
      quality: 'none',
    };

    for (const side of ['left', 'right'] as const) {
      const role = roleOf(side, this.config.stance);
      const { reading, punch, dropStartedAt } = this.arms[side].update(
        frame,
        side,
        dtSec,
        this.config,
      );
      result.arms[side] = reading;
      if (punch) this.hold(side, punch);
      if (dropStartedAt !== null) {
        result.guardDrops.push({ id: this.nextDropId++, t: dropStartedAt, side, role });
      }
    }

    // Hand back to the guard? Watched per held punch on its own arm's extension.
    for (const p of this.pending) {
      if (p.returnMs !== undefined) continue;
      const age = frame.t - p.punch.t;
      const arm = result.arms[p.side];
      const back = p.punch.peakExtension - RETURN_FRACTION * p.punch.gain;
      if (arm.tracked && arm.extension <= back) p.returnMs = Math.max(0, age);
      else if (arm.tracked && age > RETURN_LIMIT_MS) p.returnMs = null;
    }
    // Released after the de-duplication hold, once the return is known (or can't be).
    while (this.pending[0]) {
      const head = this.pending[0];
      const age = frame.t - head.punch.t;
      if (age <= RELEASE_DELAY_MS) break;
      if (head.returnMs === undefined && age <= RETURN_LIMIT_MS) break;
      this.pending.shift();
      result.punches.push(this.toEvent(head));
    }

    const face =
      isReliable(frame.image[LM.mouthLeft], this.config) &&
      isReliable(frame.image[LM.mouthRight], this.config);
    result.quality =
      !result.arms.left.tracked || !result.arms.right.tracked
        ? 'partial'
        : face
          ? 'good'
          : 'faceHidden';
    this.lastResult = result;
    return result;
  }

  /** Queues a punch, dropping it or a held one if both arms "punched" at the same moment. */
  private hold(side: Side, punch: DetectedPunch): void {
    const clash = this.pending.find(
      (p) => p.side !== side && Math.abs(p.punch.t - punch.t) < this.config.dedupeWindowMs,
    );
    if (clash) {
      if (punch.gain > clash.punch.gain) {
        clash.side = side;
        clash.punch = punch;
      }
      return;
    }
    // A second punch from the same arm before it came back (a double jab) ends the wait: the
    // hand returned as far as it needed to throw again.
    for (const p of this.pending) {
      if (p.side === side && p.returnMs === undefined) {
        p.returnMs = Math.max(0, punch.t - punch.durationMs - p.punch.t);
      }
    }
    this.pending.push({ side, punch });
    this.pending.sort((a, b) => a.punch.t - b.punch.t);
  }

  private toEvent({ side, punch, returnMs }: PendingPunch): PunchEvent {
    return {
      ...(returnMs === undefined ? {} : { returnMs }),
      id: this.nextPunchId++,
      side,
      role: roleOf(side, this.config.stance),
      t: punch.t,
      kind: punch.kind,
      peakSpeed: punch.peakSpeed,
      durationMs: punch.durationMs,
      elbowAngle: punch.elbowAngle,
    };
  }
}
