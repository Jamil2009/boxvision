import type { Vec3 } from './types';

/**
 * One Euro filter (Casiez, Roussel & Vogel, CHI 2012).
 *
 * A low-pass filter whose cutoff rises with speed: when the hand is still, a low cutoff
 * removes landmark jitter; when it moves fast, a high cutoff keeps lag small. That trade-off
 * is exactly what punch detection needs — a plain moving average would either let jitter
 * through or smear the speed peak of a jab.
 */
export interface OneEuroParams {
  /** Cutoff at zero speed, Hz. Lower = smoother at rest. */
  minCutoff: number;
  /** How fast the cutoff grows with speed. Higher = less lag on fast motion. */
  beta: number;
  /** Cutoff used to smooth the derivative, Hz. */
  dCutoff: number;
}

const alpha = (cutoffHz: number, dtSec: number): number => {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSec);
};

export class OneEuroFilter {
  private prev: number | null = null;
  private prevDeriv = 0;

  constructor(private readonly params: OneEuroParams) {}

  filter(value: number, dtSec: number): number {
    if (this.prev === null || dtSec <= 0) {
      this.prev = value;
      return value;
    }
    const deriv = (value - this.prev) / dtSec;
    const aD = alpha(this.params.dCutoff, dtSec);
    this.prevDeriv = aD * deriv + (1 - aD) * this.prevDeriv;
    const cutoff = this.params.minCutoff + this.params.beta * Math.abs(this.prevDeriv);
    const a = alpha(cutoff, dtSec);
    this.prev = a * value + (1 - a) * this.prev;
    return this.prev;
  }

  reset(): void {
    this.prev = null;
    this.prevDeriv = 0;
  }
}

export class OneEuroFilter3 {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;
  private readonly fz: OneEuroFilter;

  constructor(params: OneEuroParams) {
    this.fx = new OneEuroFilter(params);
    this.fy = new OneEuroFilter(params);
    this.fz = new OneEuroFilter(params);
  }

  filter(v: Vec3, dtSec: number): Vec3 {
    return {
      x: this.fx.filter(v.x, dtSec),
      y: this.fy.filter(v.y, dtSec),
      z: this.fz.filter(v.z, dtSec),
    };
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
    this.fz.reset();
  }
}
