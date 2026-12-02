import { describe, expect, it } from 'vitest';
import type { HistoryEntry } from './history';
import {
  customProgram,
  DEFAULT_PACE,
  metTarget,
  PROGRAMS,
  programDurationSec,
  targetPace,
  usualPace,
} from './programs';

const entry = (perMinute: number, source: 'camera' | 'file' = 'camera', durationMs = 180_000) =>
  ({
    id: `${perMinute}-${source}-${durationMs}`,
    startedAt: '2026-12-01T10:00:00.000Z',
    source,
    durationMs,
    total: Math.round((perMinute * durationMs) / 60_000),
    perMinute,
    peakSpeed: 8,
    meanSpeed: 6,
    guardDrops: 0,
    topCombo: null,
    drill: null,
  }) satisfies HistoryEntry;

describe('usualPace', () => {
  it('is the median of recent full-length camera rounds', () => {
    expect(usualPace([entry(40), entry(70), entry(50)])).toBe(50);
    expect(usualPace([entry(40), entry(50)])).toBe(45);
  });

  it('ignores videos, short rounds and old rounds', () => {
    expect(usualPace([entry(90, 'file'), entry(90, 'camera', 30_000)])).toBeNull();
    const many = [...Array.from({ length: 10 }, () => entry(50)), entry(200)];
    expect(usualPace(many)).toBe(50); // the 11th (oldest) round is outside the sample
  });
});

describe('targetPace', () => {
  it('scales the usual pace, with a default for a new athlete', () => {
    expect(targetPace({ kind: 'pace', factor: 1.1 }, 50, null)).toBe(55);
    expect(targetPace({ kind: 'pace', factor: 1.1 }, null, null)).toBe(
      Math.round(DEFAULT_PACE * 1.1),
    );
  });

  it('holds a share of the first round and waits for it', () => {
    expect(targetPace({ kind: 'hold', share: 0.9 }, 50, 60)).toBe(54);
    expect(targetPace({ kind: 'hold', share: 0.9 }, 50, null)).toBeNull();
  });

  it('has no number for free and combination rounds', () => {
    expect(targetPace({ kind: 'free' }, 50, 60)).toBeNull();
    expect(targetPace({ kind: 'combos', level: 'basic' }, 50, 60)).toBeNull();
  });

  it('allows one punch per minute of counting slack', () => {
    expect(metTarget(54, 55)).toBe(true);
    expect(metTarget(53.9, 55)).toBe(false);
  });
});

describe('programs', () => {
  it('are well formed', () => {
    for (const p of Object.values(PROGRAMS)) {
      expect(p.rounds.length).toBeGreaterThan(1);
      expect(p.rounds.every((r) => r.lengthSec >= 30)).toBe(true);
      // "hold" needs a first round to measure against.
      expect(p.rounds[0]?.focus.kind).not.toBe('hold');
    }
  });

  it('builds the custom plan and totals the time', () => {
    const p = customProgram(3, 180, 60);
    expect(p.rounds).toHaveLength(3);
    expect(programDurationSec(p)).toBe(3 * 180 + 2 * 60);
    expect(programDurationSec(PROGRAMS.intervals)).toBe(8 * 30 + 7 * 30);
  });
});
