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
/** The key a label file is stored under: derived from its own video. */
const KEY = 'clip.mp4|100|10.00';

describe('backup', () => {
  it('round-trips and rejects other files', () => {
    const b = makeBackup([entry(1)], { [KEY]: labelFile('2026-12-01T00:00:00Z') }, now);
    expect(parseBackup(JSON.stringify(b))).toEqual(b);
    expect(parseBackup('{"format":"boxvision.labels"}')).toBeNull();
    expect(parseBackup('not json')).toBeNull();
  });

  it('drops malformed parts but keeps the rest', () => {
    const raw = JSON.stringify({
      format: 'boxvision.backup',
      history: [entry(1), { id: 'broken' }],
      labels: { anything: labelFile('2026-12-01T00:00:00Z'), bad: { nope: true } },
    });
    const b = parseBackup(raw);
    expect(b?.history).toHaveLength(1);
    // Re-keyed from the file's own video, whatever key the file used.
    expect(Object.keys(b?.labels ?? {})).toEqual([KEY]);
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
    expect(
      mergeBackup([], { [KEY]: older }, makeBackup([], { [KEY]: newer }, now)).labels[KEY],
    ).toBe(newer);
    const kept = mergeBackup([], { [KEY]: newer }, makeBackup([], { [KEY]: older }, now));
    expect(kept.labels[KEY]).toBe(newer);
    expect(kept.videosUpdated).toBe(0);
  });

  it("never pushes the device's own rounds out, even with newer rounds in the file", () => {
    const local = Array.from({ length: MAX_HISTORY }, (_, i) => ({
      ...entry(1),
      id: `old${i}`,
      startedAt: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
    }));
    const newer = Array.from({ length: 30 }, (_, i) => ({
      ...entry(1),
      id: `new${i}`,
      startedAt: new Date(Date.UTC(2026, 5, 1) + i * 60_000).toISOString(),
    }));
    const r = mergeBackup(local, {}, makeBackup(newer, {}, now));
    expect(r.history).toHaveLength(MAX_HISTORY);
    expect(r.history.every((e) => e.id.startsWith('old'))).toBe(true);
    expect([r.roundsAdded, r.roundsSkipped]).toEqual([0, 30]);
  });

  it('rejects implausible rounds and edits dated in the future', () => {
    const forged = { ...entry(5), id: 'forged', perMinute: 9000 };
    const b = parseBackup(
      JSON.stringify({ format: 'boxvision.backup', history: [entry(4), forged], labels: {} }),
    );
    expect(b?.history.map((e) => e.id)).toEqual(['r4']);
    const mine = labelFile('2026-12-01T00:00:00Z', 1);
    const future = labelFile('2999-01-01T00:00:00Z', 7);
    // A future date counts as "now", which still beats an older local edit...
    expect(
      mergeBackup([], { [KEY]: mine }, makeBackup([], { [KEY]: future }, now)).labels[KEY],
    ).toBe(future);
    // ...but not one made at the same moment or later.
    const fresh = labelFile(new Date(Date.now() + 60_000).toISOString(), 2);
    expect(
      mergeBackup([], { [KEY]: fresh }, makeBackup([], { [KEY]: future }, now)).labels[KEY],
    ).toBe(fresh);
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
