import type { PunchKind, Vec3 } from './types';

/**
 * Rule-based punch detector for one arm (v1).
 *
 * The signal is the arm's *extension*: shoulder→wrist distance divided by the arm's own
 * length (upper arm + forearm), so 0.4 ≈ guard and 1.0 = fully straight. Using a ratio makes
 * the detector independent of the athlete's size and distance from the camera.
 *
 * A punch is an extension that
 *   1. rises by at least `minGain` above its recent minimum,
 *   2. while the wrist moves faster than `triggerSpeed`,
 *   3. reaches at least `minExtension`, and
 *   4. peaks at a wrist speed of at least `minPeakSpeed`.
 * It ends as soon as the extension falls `retractDrop` below its peak. The retraction that
 * follows is fast too, but extension *decreases* during it, so it never starts a new punch.
 *
 * Type is a heuristic: a nearly straight elbow means a straight punch; otherwise a mostly
 * upward wrist velocity means an uppercut, and anything else is a hook. Version 2 replaces
 * this with a classifier trained on labelled footage.
 */
export interface PunchDetectorConfig {
  /** Peak wrist speed a movement must reach to count as a punch, m/s. */
  minPeakSpeed: number;
  /**
   * Peaks above this are tracking glitches (a landmark jumping between body parts), not
   * punches: elite boxers' fists peak around 9–10 m/s. m/s.
   */
  maxPlausibleSpeed: number;
  /** Wrist speed at which a rising extension starts being tracked, m/s. */
  triggerSpeed: number;
  /** Required rise of extension above its recent minimum. */
  minGain: number;
  /** Extension the arm must reach at its peak. */
  minExtension: number;
  /** Fall from peak extension that marks the end of the punch. */
  retractDrop: number;
  /** A tracked extension longer than this is closed (a reach, not a punch). */
  maxDurationMs: number;
  /** Look-back window for the "recent minimum" extension, ms. */
  baselineWindowMs: number;
  /** Elbow angle at or above which a punch counts as straight, degrees. */
  straightElbowDeg: number;
  /** Upward speed must exceed horizontal speed by this factor for an uppercut. */
  uppercutRatio: number;
}

export const DEFAULT_PUNCH_CONFIG: PunchDetectorConfig = {
  minPeakSpeed: 2.5,
  maxPlausibleSpeed: 12,
  triggerSpeed: 1.2,
  minGain: 0.12,
  minExtension: 0.5,
  retractDrop: 0.05,
  maxDurationMs: 800,
  baselineWindowMs: 600,
  straightElbowDeg: 145,
  uppercutRatio: 1.2,
};

/** Measurements for one arm in one frame, all in world (metric) coordinates. */
export interface ArmSample {
  t: number;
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
}

interface ActivePunch {
  startT: number;
  baseline: number;
  maxExt: number;
  maxExtT: number;
  peakSpeed: number;
  peakVelocity: Vec3;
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
      const baseline = this.recentMin();
      if (
        rising &&
        s.speed >= this.config.triggerSpeed &&
        s.extension - baseline >= this.config.minGain
      ) {
        const baselineT = this.history.find((h) => h.ext === baseline)?.t ?? s.t;
        this.active = {
          startT: baselineT,
          baseline,
          maxExt: s.extension,
          maxExtT: s.t,
          peakSpeed: s.speed,
          peakVelocity: s.velocity,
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
    // Only the outward phase counts towards peak speed and direction.
    if (rising && s.speed > a.peakSpeed) {
      a.peakSpeed = s.speed;
      a.peakVelocity = s.velocity;
    }
    a.maxElbow = Math.max(a.maxElbow, s.elbowAngle);

    const retracting = s.extension <= a.maxExt - this.config.retractDrop;
    const timedOut = s.t - a.startT > this.config.maxDurationMs;
    if (!retracting && !timedOut) return null;

    this.active = null;
    // Restart the baseline from here so a double jab needs a real second extension.
    this.history = [{ t: s.t, ext: s.extension }];

    const isPunch =
      a.peakSpeed >= this.config.minPeakSpeed &&
      a.peakSpeed <= this.config.maxPlausibleSpeed &&
      a.maxExt >= this.config.minExtension &&
      a.maxExt - a.baseline >= this.config.minGain;
    if (!isPunch) return null;

    return {
      t: a.maxExtT,
      kind: classifyPunch(a.maxElbow, a.peakVelocity, this.config),
      peakSpeed: a.peakSpeed,
      durationMs: a.maxExtT - a.startT,
      elbowAngle: a.maxElbow,
    };
  }

  private recentMin(): number {
    let min = Infinity;
    for (const h of this.history) min = Math.min(min, h.ext);
    return min;
  }
}
