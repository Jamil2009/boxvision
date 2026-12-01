import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from './oneEuroFilter';
import { angleDeg } from './vec';

describe('angleDeg', () => {
  it('measures right and straight angles', () => {
    expect(angleDeg({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toBeCloseTo(
      90,
    );
    expect(angleDeg({ x: -1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBeCloseTo(
      180,
    );
  });
  it('returns 0 for a degenerate triangle instead of NaN', () => {
    const p = { x: 1, y: 1, z: 1 };
    expect(angleDeg(p, p, p)).toBe(0);
  });
});

describe('OneEuroFilter', () => {
  const params = { minCutoff: 1, beta: 0.5, dCutoff: 1 };

  it('passes a constant signal through unchanged', () => {
    const f = new OneEuroFilter(params);
    for (let i = 0; i < 50; i++) expect(f.filter(3, 1 / 60)).toBeCloseTo(3);
  });

  it('reduces jitter around a still value', () => {
    const f = new OneEuroFilter(params);
    let maxDev = 0;
    for (let i = 0; i < 300; i++) {
      const out = f.filter(i % 2 === 0 ? 1.01 : 0.99, 1 / 60);
      if (i > 30) maxDev = Math.max(maxDev, Math.abs(out - 1));
    }
    expect(maxDev).toBeLessThan(0.005);
  });

  it('follows a fast step closely', () => {
    const f = new OneEuroFilter({ minCutoff: 1, beta: 5, dCutoff: 1 });
    for (let i = 0; i < 30; i++) f.filter(0, 1 / 60);
    let out = 0;
    for (let i = 0; i < 6; i++) out = f.filter(1, 1 / 60); // 100 ms after the step
    expect(out).toBeGreaterThan(0.8);
  });
});
