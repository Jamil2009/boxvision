import type { PunchKind, Vec3 } from './types';

/**
 * Punch detector for one arm (v2).
 *
 * The signal is the arm's *extension*: how straight the arm is, from 0.4 (folded, in guard)
 * to 1.0 (fully straight). The analyser blends two estimates of it: straightness in the image
 * (robust when the arm moves across the frame, e.g. filmed from the side) and in metric 3D
 * (needed when the arm points at the camera). See analyzer.ts.
 *
 * A punch is a *prominent, fast-rising peak* of extension:
 *   1. it rises at least `minGain` above its recent minimum,
 *   2. at an average rate of at least `minRiseRate` per second,
 *   3. and peaks at `minExtension` or more.
 * It ends when extension falls `retractDrop` below the peak (or tracking is lost right after
 * the peak, which happens when the arms cross). The retraction itself never counts: extension
 * decreases during it.
 *
 * v1 gated on wrist speed in m/s instead. Measured against hand-labelled footage, that missed a
 * third of real punches filmed from the side, where MediaPipe's depth estimate (and so the
 * metric speed) is poor. Speed is still measured and reported, just not trusted as a gate.
 */
export interface PunchDetectorConfig {
  /** Required rise of extension above its recent minimum. */
  minGain: number;
  /** Required average rise rate of extension, per second (separates punches from reaches). */
  minRiseRate: number;
  /** Extension the arm must reach at its peak. */
  minExtension: number;
  /** Fall from peak extension that marks the end of the punch. */
  retractDrop: number;
  /** A rise that lasts longer than this is closed and judged as is, ms. */
  maxDurationMs: number;
  /** Look-back window for the "recent minimum" extension, ms. */
  baselineWindowMs: number;
  /** Optional speed gate, m/s. 0 disables it (default). */
  minPeakSpeed: number;
  /** Reported speeds are capped here: faster readings are tracking noise, m/s. */
  maxPlausibleSpeed: number;
  /** Elbow angle at or above which a punch counts as straight, degrees. */
  straightElbowDeg: number;
  /** Upward speed must exceed horizontal speed by this factor for an uppercut. */
  uppercutRatio: number;
}

/** Calibrated on hand-labelled clips (research/labels.json); see README › Accuracy. */
export const DEFAULT_PUNCH_CONFIG: PunchDetectorConfig = {
  minGain: 0.08,
  minRiseRate: 0.6,
  minExtension: 0.7,
  retractDrop: 0.04,
  maxDurationMs: 600,
  baselineWindowMs: 500,
  minPeakSpeed: 0,
  maxPlausibleSpeed: 12,
  straightElbowDeg: 145,
  uppercutRatio: 1.2,
};

/** Extension within this of the minimum still counts as "at rest" when timing a rise. */
const BASELINE_TOLERANCE = 0.01;

export interface ArmSample {
  t: number;
  /** Blended arm straightness, 0…1. */
  extension: number;
  /** Wrist velocity relative to the shoulder, m/s. y grows downwards. */
  velocity: Vec3;
  speed: number;
  elbowAngle: number;
}

export interface DetectedPunch {
  t: number;
  kind: PunchKind;
  peakSpeed: number;
  durationMs: number;
  elbowAngle: number;
  /** Rise of extension above its baseline: how pronounced the punch was. */
  gain: number;
  /** Extension at the peak; peak minus gain is where the punch started (the guard). */
  peakExtension: number;
}

interface ActivePunch {
  startT: number;
  baseline: number;
  maxExt: number;
  maxExtT: number;
  peakSpeed: number;
  peakVelocity: Vec3;
  riseSpeedSum: number;
  riseSamples: number;
  maxElbow: number;
}

export function classifyPunch(
  elbowAngle: number,
  velocity: Vec3,
  config: Pick<PunchDetectorConfig, 'straightElbowDeg' | 'uppercutRatio'>,
): PunchKind {
  if (elbowAngle >= config.straightElbowDeg) return 'straight';
  const upward = -velocity.y;
  const horizontal = Math.hypot(velocity.x, velocity.z);
  if (upward > 0 && upward > config.uppercutRatio * horizontal) return 'uppercut';
  return 'hook';
}

export class PunchDetector {
  private history: { t: number; ext: number }[] = [];
  private prevExt: number | null = null;
  private active: ActivePunch | null = null;

  constructor(private config: PunchDetectorConfig = DEFAULT_PUNCH_CONFIG) {}

  setConfig(config: PunchDetectorConfig): void {
    this.config = config;
  }

  /** True while a punch is being tracked; the guard monitor ignores the arm meanwhile. */
  get isActive(): boolean {
    return this.active !== null;
  }

  reset(): void {
    this.history = [];
    this.prevExt = null;
    this.active = null;
  }

  /**
   * Call when the arm stops being tracked. A punch whose peak was already reached still
   * counts: arms often occlude each other right after full extension.
   */
  finish(): DetectedPunch | null {
    const a = this.active;
    this.reset();
    if (!a) return null;
    const punch = this.toPunch(a);
    return this.qualifies(a, punch) ? punch : null;
  }

  /**
   * The one rule for "this was a punch", whether it ended by retracting or by the arm
   * leaving view: pronounced, fast, far enough and quick enough. A slow reach that happens
   * to lose tracking is still a reach.
   */
  private qualifies(a: ActivePunch, punch: DetectedPunch): boolean {
    const gain = a.maxExt - a.baseline;
    const riseSec = Math.max((a.maxExtT - a.startT) / 1000, 1e-3);
    return (
      gain >= this.config.minGain &&
      gain / riseSec >= this.config.minRiseRate &&
      a.maxExt >= this.config.minExtension &&
      punch.peakSpeed >= this.config.minPeakSpeed
    );
  }

  push(s: ArmSample): DetectedPunch | null {
    const rising = this.prevExt !== null && s.extension > this.prevExt;
    this.prevExt = s.extension;

    this.history.push({ t: s.t, ext: s.extension });
    while (
      this.history.length > 0 &&
      s.t - (this.history[0]?.t ?? s.t) > this.config.baselineWindowMs
    ) {
      this.history.shift();
    }

    if (this.active === null) {
      const base = this.recentMin();
      if (rising && s.extension - base.ext >= this.config.minGain / 2) {
        this.active = {
          startT: base.t,
          baseline: base.ext,
          maxExt: s.extension,
          maxExtT: s.t,
          peakSpeed: s.speed,
          peakVelocity: s.velocity,
          riseSpeedSum: s.speed,
          riseSamples: 1,
          maxElbow: s.elbowAngle,
        };
      }
      return null;
    }

    const a = this.active;
    if (s.extension > a.maxExt) {
      a.maxExt = s.extension;
      a.maxExtT = s.t;
    }
    // Only the outward phase counts towards speed and direction.
    if (rising) {
      a.riseSpeedSum += s.speed;
      a.riseSamples += 1;
      if (s.speed > a.peakSpeed) {
        a.peakSpeed = s.speed;
        a.peakVelocity = s.velocity;
      }
    }
    a.maxElbow = Math.max(a.maxElbow, s.elbowAngle);

    const retracting = s.extension <= a.maxExt - this.config.retractDrop;
    const timedOut = s.t - a.startT > this.config.maxDurationMs;
    if (!retracting && !timedOut) return null;

    this.active = null;
    // Restart the baseline from here so a double jab needs a real second extension.
    this.history = [{ t: s.t, ext: s.extension }];

    const punch = this.toPunch(a);
    return this.qualifies(a, punch) ? punch : null;
  }

  private toPunch(a: ActivePunch): DetectedPunch {
    // A single noisy frame can spike the peak; bound it by the mean speed of the rise.
    const meanRise = a.riseSpeedSum / a.riseSamples;
    const speed = Math.min(a.peakSpeed, 2.5 * meanRise, this.config.maxPlausibleSpeed);
    return {
      t: a.maxExtT,
      kind: classifyPunch(a.maxElbow, a.peakVelocity, this.config),
      peakSpeed: speed,
      durationMs: a.maxExtT - a.startT,
      elbowAngle: a.maxElbow,
      gain: a.maxExt - a.baseline,
      peakExtension: a.maxExt,
    };
  }

  /**
   * The recent minimum extension, timed at the *last* moment the arm was still at it: the
   * start of the rise. Timing it at the first moment would stretch the rise over however long
   * the athlete held the guard and make a quick punch look slow.
   */
  private recentMin(): { t: number; ext: number } {
    let min = Infinity;
    for (const h of this.history) min = Math.min(min, h.ext);
    let start = this.history[0] ?? { t: 0, ext: Infinity };
    for (const h of this.history) if (h.ext <= min + BASELINE_TOLERANCE) start = h;
    return { t: start.t, ext: min };
  }
}
