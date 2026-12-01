import { describe, expect, it } from 'vitest';
import { chooseBucketMs, summarize } from './summary';
import type { PunchEvent } from './types';

const punch = (id: number, t: number, role: 'lead' | 'rear', speed: number): PunchEvent => ({
  id,
  t,
  side: role === 'lead' ? 'left' : 'right',
  role,
  kind: 'straight',
  peakSpeed: speed,
  durationMs: 150,
  elbowAngle: 165,
});

describe('summarize', () => {
  it('handles an empty session', () => {
    const s = summarize([], [], 0);
    expect(s.total).toBe(0);
    expect(s.perMinute).toBe(0);
    expect(s.meanSpeed).toBeNull();
    expect(s.fatigue).toBeNull();
    expect(s.buckets).toHaveLength(1);
  });

  it('counts, rates and buckets punches', () => {
    const punches = [
      punch(1, 1000, 'lead', 4),
      punch(2, 16_000, 'rear', 6),
      punch(3, 29_999, 'lead', 5),
    ];
    const s = summarize(punches, [], 30_000, 15_000);
    expect(s.total).toBe(3);
    expect(s.perMinute).toBeCloseTo(6);
    expect(s.byRole).toEqual({ lead: 2, rear: 1 });
    expect(s.peakSpeed).toBe(6);
    expect(s.meanSpeed).toBeCloseTo(5);
    expect(s.buckets.map((b) => b.counts)).toEqual([
      { lead: 1, rear: 0 },
      { lead: 1, rear: 1 },
    ]);
  });

  it('sizes buckets to the session length', () => {
    expect(chooseBucketMs(10_000)).toBe(2_000);
    expect(chooseBucketMs(90_000)).toBe(10_000);
    expect(chooseBucketMs(180_000)).toBe(15_000);
    expect(summarize([], [], 10_000).buckets).toHaveLength(5);
  });

  it('compares the first and last third of punches for fatigue', () => {
    const punches = Array.from({ length: 9 }, (_, i) =>
      punch(i, i * 1000, 'lead', i < 3 ? 5 : i >= 6 ? 4 : 4.5),
    );
    const s = summarize(punches, [], 10_000);
    expect(s.fatigue?.early).toBeCloseTo(5);
    expect(s.fatigue?.late).toBeCloseTo(4);
    expect(s.fatigue?.change).toBeCloseTo(-0.2);
  });
});
