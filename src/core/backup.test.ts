import { describe, expect, it } from 'vitest';
import { makeBackup, mergeBackup, parseBackup } from './backup';
import { MAX_HISTORY, type HistoryEntry } from './history';
import type { LabelFile } from './labels';

const entry = (day: number, total = 40): HistoryEntry => ({
  id: `r${day}`,
  startedAt: new Date(Date.UTC(2026, 10, day, 18)).toISOString(),
  source: 'camera',
  durationMs: 180_000,
  total,
  perMinute: total / 3,
  peakSpeed: 7,
  meanSpeed: 5,
  guardDrops: 1,
  topCombo: '1-2',
  drill: null,
});

const labelFile = (updatedAt: string, n = 1): LabelFile => ({
  format: 'boxvision.labels',
  version: 1,
  video: { name: 'clip.mp4', durationSec: 10, sizeBytes: 100 },
  labels: Array.from({ length: n }, (_, i) => ({ t: i + 0.5, number: 1, sure: true })),
  updatedAt,
});

const now = new Date('2026-12-02T12:00:00Z');

describe('backup', () => {
  it('round-trips and rejects other files', () => {
    const b = makeBackup([entry(1)], { k: labelFile('2026-12-01T00:00:00Z') }, now);
    expect(parseBackup(JSON.stringify(b))).toEqual(b);
    expect(parseBackup('{"format":"boxvision.labels"}')).toBeNull();
    expect(parseBackup('not json')).toBeNull();
  });

  it('drops malformed parts but keeps the rest', () => {
    const raw = JSON.stringify({
      format: 'boxvision.backup',
      history: [entry(1), { id: 'broken' }],
      labels: { good: labelFile('2026-12-01T00:00:00Z'), bad: { nope: true } },
    });
    const b = parseBackup(raw);
    expect(b?.history).toHaveLength(1);
    expect(Object.keys(b?.labels ?? {})).toEqual(['good']);
  });

  it('merges without duplicates, newest first, and is idempotent', () => {
    const file = makeBackup([entry(2), entry(3)], {}, now);
    const once = mergeBackup([entry(1), entry(2)], {}, file);
    expect(once.history.map((e) => e.id)).toEqual(['r3', 'r2', 'r1']);
    expect(once.roundsAdded).toBe(1);
    const twice = mergeBackup(once.history, once.labels, file);
    expect(twice.roundsAdded).toBe(0);
    expect(twice.history).toEqual(once.history);
  });

  it('keeps the more recently edited labels of a video', () => {
    const older = labelFile('2026-12-01T00:00:00Z', 1);
    const newer = labelFile('2026-12-02T00:00:00Z', 5);
    expect(mergeBackup([], { k: older }, makeBackup([], { k: newer }, now)).labels.k).toBe(newer);
    const kept = mergeBackup([], { k: newer }, makeBackup([], { k: older }, now));
    expect(kept.labels.k).toBe(newer);
    expect(kept.videosUpdated).toBe(0);
  });

  it('respects the history cap and counts only rounds that stayed', () => {
    const full = Array.from({ length: MAX_HISTORY }, (_, i) => ({
      ...entry(1),
      id: `x${i}`,
      startedAt: new Date(Date.UTC(2026, 10, 20) + i * 60_000).toISOString(),
    }));
    const old = mergeBackup(full, {}, makeBackup([entry(1)], {}, now)); // older than all
    expect(old.history).toHaveLength(MAX_HISTORY);
    expect(old.roundsAdded).toBe(0);
  });
});
