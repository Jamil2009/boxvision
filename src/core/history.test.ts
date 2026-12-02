import { describe, expect, it } from 'vitest';
import {
  addEntry,
  buildEntry,
  MAX_HISTORY,
  parseHistory,
  personalBests,
  type HistoryEntry,
} from './history';
import type { PunchEvent } from './types';

const punches = (n: number, speed = 4): PunchEvent[] =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    t: i * 400,
    side: i % 2 ? 'right' : 'left',
    role: i % 2 ? 'rear' : 'lead',
    kind: 'straight',
    peakSpeed: speed,
    durationMs: 150,
    elbowAngle: 165,
  }));

function entry(startedAt: string, perMinute: number, peak: number | null = 5): HistoryEntry {
  const base = buildEntry({
    startedAt: new Date(startedAt),
    source: 'camera',
    durationMs: 60_000,
    punches: punches(10),
    drops: [],
    drill: null,
  });
  if (!base) throw new Error('expected a saved entry');
  return { ...base, id: startedAt, perMinute, peakSpeed: peak };
}

describe('buildEntry', () => {
  it('summarises a round, including its most common combination', () => {
    const e = buildEntry({
      startedAt: new Date('2026-12-01T10:00:00Z'),
      source: 'file',
      durationMs: 30_000,
      punches: punches(6, 5.26),
      drops: [],
      drill: { called: 4, hits: 3, accuracy: 0.75, meanReactionMs: 420, bestReactionMs: 300 },
    });
    expect(e).toMatchObject({
      source: 'file',
      total: 6,
      perMinute: 12,
      peakSpeed: 5.3,
      topCombo: '1-2-1-2-1-2',
      drill: { called: 4, accuracy: 0.75, meanReactionMs: 420 },
    });
  });

  it('does not save tiny or empty rounds', () => {
    const base = { startedAt: new Date(), source: 'camera' as const, drops: [], drill: null };
    expect(buildEntry({ ...base, durationMs: 5000, punches: punches(5) })).toBeNull();
    expect(buildEntry({ ...base, durationMs: 60_000, punches: [] })).toBeNull();
  });
});

describe('parseHistory', () => {
  it('round-trips valid entries', () => {
    const list = [entry('2026-12-01T10:00:00Z', 50)];
    expect(parseHistory(JSON.stringify(list))).toEqual(list);
  });

  it('drops malformed data instead of crashing', () => {
    expect(parseHistory('not json')).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    expect(
      parseHistory(JSON.stringify([{ id: 1 }, entry('2026-12-01T10:00:00Z', 40)])),
    ).toHaveLength(1);
    expect(parseHistory(null)).toEqual([]);
  });
});

describe('addEntry and personalBests', () => {
  it('keeps newest first, replaces duplicates and caps the list', () => {
    let list = addEntry([], entry('2026-12-01T10:00:00Z', 40));
    list = addEntry(list, entry('2026-12-02T10:00:00Z', 55));
    list = addEntry(list, entry('2026-12-01T10:00:00Z', 45)); // same id: replaced
    expect(list.map((e) => e.perMinute)).toEqual([55, 45]);
    for (let i = 0; i < MAX_HISTORY + 5; i++)
      list = addEntry(list, entry(new Date(2027, 0, 1, 0, i).toISOString(), 1));
    expect(list).toHaveLength(MAX_HISTORY);
  });

  it('finds the best pace and fastest punch', () => {
    const list = [entry('2026-12-01T10:00:00Z', 40, 6.1), entry('2026-12-02T10:00:00Z', 55, 5.2)];
    const b = personalBests(list);
    expect(b.rounds).toBe(2);
    expect(b.totalPunches).toBe(20);
    expect(b.bestPace?.perMinute).toBe(55);
    expect(b.fastest?.peakSpeed).toBe(6.1);
    expect(personalBests([])).toEqual({
      rounds: 0,
      totalPunches: 0,
      bestPace: null,
      fastest: null,
    });
  });

  it('takes no pace record from a round shorter than a minute', () => {
    const flurry = { ...entry('2026-12-03T10:00:00Z', 166, 9), durationMs: 10_000 };
    const b = personalBests([entry('2026-12-01T10:00:00Z', 50), flurry]);
    expect(b.bestPace?.perMinute).toBe(50);
    expect(b.fastest?.peakSpeed).toBe(9); // a fast punch is a fast punch, however short the round
  });
});
