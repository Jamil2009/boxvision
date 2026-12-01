import type { GuardDropEvent, HandRole, PunchEvent, PunchKind } from './types';

export const ROLES: readonly HandRole[] = ['lead', 'rear'];
export const KINDS: readonly PunchKind[] = ['straight', 'hook', 'uppercut'];

export interface Bucket {
  /** Bucket start and end on the session clock, ms. */
  start: number;
  end: number;
  counts: Record<HandRole, number>;
  /** Mean peak speed of punches in the bucket, m/s; null when there were none. */
  meanSpeed: number | null;
}

export interface Fatigue {
  /** Mean peak speed of the first and last third of punches, m/s. */
  early: number;
  late: number;
  /** Relative change, e.g. -0.12 = 12 % slower at the end. */
  change: number;
}

export interface SessionSummary {
  durationMs: number;
  total: number;
  perMinute: number;
  byRole: Record<HandRole, number>;
  matrix: Record<HandRole, Record<PunchKind, number>>;
  meanSpeed: number | null;
  peakSpeed: number | null;
  guardDrops: number;
  guardDropsByRole: Record<HandRole, number>;
  /** Width of each bucket, ms. */
  bucketMs: number;
  buckets: Bucket[];
  /** Null when there are too few punches for a meaningful comparison. */
  fatigue: Fatigue | null;
}

const BUCKET_STEPS_SEC = [2, 5, 10, 15, 30, 60] as const;
const MAX_BUCKETS = 12;

/** Smallest round interval that splits the session into at most 12 buckets. */
export function chooseBucketMs(durationMs: number): number {
  const sec = BUCKET_STEPS_SEC.find((s) => durationMs / 1000 / s <= MAX_BUCKETS) ?? 60;
  return sec * 1000;
}

/** Fewer punches than this and the first/last-third comparison is noise. */
export const MIN_PUNCHES_FOR_FATIGUE = 9;

const mean = (xs: number[]): number | null =>
  xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length;

const zeroKinds = (): Record<PunchKind, number> => ({ straight: 0, hook: 0, uppercut: 0 });

export function summarize(
  punches: readonly PunchEvent[],
  drops: readonly GuardDropEvent[],
  durationMs: number,
  bucketMs = chooseBucketMs(durationMs),
): SessionSummary {
  const byRole: Record<HandRole, number> = { lead: 0, rear: 0 };
  const matrix: Record<HandRole, Record<PunchKind, number>> = {
    lead: zeroKinds(),
    rear: zeroKinds(),
  };
  for (const p of punches) {
    byRole[p.role] += 1;
    matrix[p.role][p.kind] += 1;
  }

  const guardDropsByRole: Record<HandRole, number> = { lead: 0, rear: 0 };
  for (const d of drops) guardDropsByRole[d.role] += 1;

  const bucketCount = Math.max(1, Math.ceil(durationMs / bucketMs));
  const buckets: Bucket[] = Array.from({ length: bucketCount }, (_, i) => {
    const start = i * bucketMs;
    const end = Math.min(durationMs, start + bucketMs);
    const inBucket = punches.filter(
      (p) => p.t >= start && (p.t < end || (i === bucketCount - 1 && p.t <= end)),
    );
    return {
      start,
      end,
      counts: {
        lead: inBucket.filter((p) => p.role === 'lead').length,
        rear: inBucket.filter((p) => p.role === 'rear').length,
      },
      meanSpeed: mean(inBucket.map((p) => p.peakSpeed)),
    };
  });

  const speeds = punches.map((p) => p.peakSpeed);
  let fatigue: Fatigue | null = null;
  if (punches.length >= MIN_PUNCHES_FOR_FATIGUE) {
    const ordered = [...punches].sort((a, b) => a.t - b.t);
    const third = Math.floor(ordered.length / 3);
    const early = mean(ordered.slice(0, third).map((p) => p.peakSpeed)) ?? 0;
    const late = mean(ordered.slice(-third).map((p) => p.peakSpeed)) ?? 0;
    fatigue = { early, late, change: early > 0 ? (late - early) / early : 0 };
  }

  const minutes = durationMs / 60_000;
  return {
    durationMs,
    total: punches.length,
    perMinute: minutes > 0 ? punches.length / minutes : 0,
    byRole,
    matrix,
    meanSpeed: mean(speeds),
    peakSpeed: speeds.length > 0 ? Math.max(...speeds) : null,
    guardDrops: drops.length,
    guardDropsByRole,
    bucketMs,
    buckets,
    fatigue,
  };
}
