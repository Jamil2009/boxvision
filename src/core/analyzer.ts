import { ARM, LM } from './landmarks';
import { OneEuroFilter, OneEuroFilter3, type OneEuroParams } from './oneEuroFilter';
import { DEFAULT_PUNCH_CONFIG, PunchDetector, type PunchDetectorConfig } from './punchDetector';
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
  /** Landmarks below this visibility are treated as not tracked. */
  minVisibility: number;
  /**
   * How far outside the frame a landmark may sit and still count, in normalised units.
   * MediaPipe extrapolates body parts beyond the edge; those guesses are not measurements.
   */
  frameMargin: number;
  /** A gap between frames longer than this resets all motion state, ms. */
  maxGapMs: number;
}

export const DEFAULT_ANALYZER_CONFIG: AnalyzerConfig = {
  stance: 'orthodox',
  punch: DEFAULT_PUNCH_CONFIG,
  guardGraceMs: 500,
  guardRecoverMs: 150,
  guardLineRatio: 0.75,
  chestLineRatio: 0.45,
  minVisibility: 0.5,
  frameMargin: 0.02,
  maxGapMs: 250,
};

/** A landmark is usable when the model is confident and it lies inside the frame. */
export function isReliable(
  p: ImageLandmark | undefined,
  config: Pick<AnalyzerConfig, 'minVisibility' | 'frameMargin'>,
): boolean {
  if (!p || p.visibility < config.minVisibility) return false;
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

class ArmTracker {
  readonly detector: PunchDetector;
  private readonly shoulder = new OneEuroFilter3(WORLD_FILTER);
  private readonly elbow = new OneEuroFilter3(WORLD_FILTER);
  private readonly wrist = new OneEuroFilter3(WORLD_FILTER);
  private readonly wristImageY = new OneEuroFilter(IMAGE_FILTER);
  private prevRel: Vec3 | null = null;

  private belowSince: number | null = null;
  private aboveSince: number | null = null;
  private inDrop = false;

  constructor(punch: PunchDetectorConfig) {
    this.detector = new PunchDetector(punch);
  }

  /** Recent "was the hand above chest level?" samples; null when the hips aren't visible. */
  private handsUp: { t: number; up: boolean | null }[] = [];

  reset(): void {
    this.detector.reset();
    this.shoulder.reset();
    this.elbow.reset();
    this.wrist.reset();
    this.wristImageY.reset();
    this.prevRel = null;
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
  ): {
    reading: ArmReading;
    punch: ReturnType<PunchDetector['push']>;
    dropStartedAt: number | null;
  } {
    const idx = ARM[side];
    const visible = [idx.shoulder, idx.elbow, idx.wrist].every((i) =>
      isReliable(frame.image[i], config),
    );
    const sW = frame.world[idx.shoulder];
    const eW = frame.world[idx.elbow];
    const wW = frame.world[idx.wrist];
    const wI = frame.image[idx.wrist];
    if (!visible || !sW || !eW || !wW || !wI) {
      this.reset();
      return { reading: UNTRACKED, punch: null, dropStartedAt: null };
    }

    const s = this.shoulder.filter(sW, dtSec);
    const e = this.elbow.filter(eW, dtSec);
    const w = this.wrist.filter(wW, dtSec);

    const rel = sub(w, s);
    const armLength = distance(s, e) + distance(e, w);
    const extension = armLength > 0 ? length(rel) / armLength : 0;
    const velocity =
      this.prevRel && dtSec > 0 ? scale(sub(rel, this.prevRel), 1 / dtSec) : { x: 0, y: 0, z: 0 };
    this.prevRel = rel;
    const speed = length(velocity);

    const wristY = this.wristImageY.filter(wI.y, dtSec);
    this.recordHandsUp(frame, wristY, config);

    let punch = this.detector.push({
      t: frame.t,
      extension,
      velocity,
      speed,
      elbowAngle: angleDeg(s, e, w),
    });
    // Punches are thrown from the guard. A fast arm swing that starts at belly height is a
    // gesture (reaching, waving, adjusting a glove), not a punch.
    if (punch && this.startedBelowChest(punch.t - punch.durationMs)) punch = null;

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
    if (sL && sR && isReliable(hL, config) && isReliable(hR, config) && hL && hR) {
      const shoulderY = (sL.y + sR.y) / 2;
      const hipY = (hL.y + hR.y) / 2;
      up = wristY < shoulderY + config.chestLineRatio * (hipY - shoulderY);
    }
    this.handsUp.push({ t: frame.t, up });
    while (this.handsUp.length > 0 && frame.t - (this.handsUp[0]?.t ?? frame.t) > 1500) {
      this.handsUp.shift();
    }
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
    // While punching the hand legitimately leaves the guard (uppercuts start low).
    const below = wristY > guardLine && !this.detector.isActive;

    if (below) {
      this.aboveSince = null;
      this.belowSince ??= frame.t;
      if (!this.inDrop && frame.t - this.belowSince >= config.guardGraceMs) {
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
    if (resetIds) {
      this.nextPunchId = 1;
      this.nextDropId = 1;
    }
  }

  push(frame: PoseFrame): FrameResult {
    // The same frame delivered twice (e.g. two video callbacks) carries no new motion.
    if (this.lastResult && frame.t === this.prevT) {
      return { ...this.lastResult, punches: [], guardDrops: [] };
    }
    if (
      this.prevT !== null &&
      (frame.t <= this.prevT || frame.t - this.prevT > this.config.maxGapMs)
    ) {
      this.reset();
    }
    const dtSec = this.prevT === null ? 0 : (frame.t - this.prevT) / 1000;
    this.prevT = frame.t;

    const result: FrameResult = {
      punches: [],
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
      if (punch) {
        result.punches.push({ id: this.nextPunchId++, side, role, ...punch });
      }
      if (dropStartedAt !== null) {
        result.guardDrops.push({ id: this.nextDropId++, t: dropStartedAt, side, role });
      }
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
}
