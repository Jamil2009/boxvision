import { describe, expect, it } from 'vitest';
import { coachNotes, findNotes, type RoundInput } from './coachNotes';
import type { HistoryEntry } from './history';
import type { GuardDropEvent, HandRole, PunchEvent, PunchKind } from './types';

let id = 0;
const punch = (
  t: number,
  role: HandRole = 'lead',
  kind: PunchKind = 'straight',
  speed = 6,
): PunchEvent => ({
  id: id++,
  t,
  side: role === 'lead' ? 'left' : 'right',
  role,
  kind,
  peakSpeed: speed,
  durationMs: 150,
  elbowAngle: 160,
});
const drop = (t: number, role: HandRole): GuardDropEvent => ({ id: id++, t, side: 'left', role });

/** Evenly spread punches over `ms`, alternating hands, in pairs (1-2) unless `singles`. */
function round(
  ms: number,
  n: number,
  opts: { singles?: boolean; kinds?: PunchKind[] } = {},
): PunchEvent[] {
  const step = ms / n;
  return Array.from({ length: n }, (_, i) => {
    const pairOffset = opts.singles ? 0 : i % 2 === 1 ? -step + 300 : 0;
    const kind = opts.kinds?.[i % opts.kinds.length] ?? 'straight';
    return punch(i * step + pairOffset + 100, i % 2 ? 'rear' : 'lead', kind);
  });
}

const base = (over: Partial<RoundInput> = {}): RoundInput => ({
  durationMs: 180_000,
  punches: round(180_000, 120, { kinds: ['straight', 'hook', 'straight', 'uppercut'] }),
  drops: [],
  drill: null,
  history: [],
  workoutPaceChange: null,
  ...over,
});

const ids = (r: RoundInput) => findNotes(r).map((n) => n.id);

describe('coach notes', () => {
  it('asks for a real round before advising', () => {
    expect(ids(base({ durationMs: 20_000 }))).toEqual(['tooShort']);
    expect(ids(base({ punches: round(180_000, 5) }))).toEqual(['tooShort']);
  });

  it('flags a dropping guard and names the hand, or praises a solid one', () => {
    const drops = [
      drop(10_000, 'rear'),
      drop(50_000, 'rear'),
      drop(90_000, 'lead'),
      drop(120_000, 'rear'),
    ];
    const note = findNotes(base({ drops })).find((n) => n.id === 'guardDrops');
    expect(note).toMatchObject({ count: 4, hand: 'rear' });
    expect(ids(base())).toContain('guardSolid');
  });

  it('sees the pace and the speed fade by the end of the round', () => {
    const early = round(60_000, 60);
    const late = round(60_000, 25).map((p) => ({ ...p, t: p.t + 120_000, peakSpeed: 4 }));
    const mid = round(60_000, 40).map((p) => ({ ...p, t: p.t + 60_000 }));
    const r = base({ punches: [...early, ...mid, ...late] });
    expect(ids(r)).toEqual(expect.arrayContaining(['paceFade', 'speedFade']));
  });

  it('spots one-handed rounds and straights only', () => {
    const lead = Array.from({ length: 40 }, (_, i) =>
      punch(i * 4000 + 100, i % 10 === 0 ? 'rear' : 'lead'),
    );
    expect(ids(base({ punches: lead }))).toEqual(
      expect.arrayContaining(['leadOnly', 'straightsOnly']),
    );
    const rear = Array.from({ length: 40 }, (_, i) =>
      punch(i * 4000 + 100, i % 4 === 0 ? 'lead' : 'rear'),
    );
    expect(ids(base({ punches: rear }))).toContain('rearHeavy');
  });

  it('tells single shots from combinations', () => {
    expect(ids(base({ punches: round(180_000, 60, { singles: true }) }))).toContain('singles');
    const fours = Array.from({ length: 15 }, (_, k) =>
      [0, 300, 600, 900].map((dt, j) =>
        punch(k * 12_000 + dt, j % 2 ? 'rear' : 'lead', j === 2 ? 'hook' : 'straight'),
      ),
    ).flat();
    expect(findNotes(base({ punches: fours })).find((n) => n.id === 'combosGood')).toMatchObject({
      longest: 4,
    });
  });

  it('finds standing still', () => {
    const punches = [
      ...round(60_000, 30),
      ...round(60_000, 30).map((p) => ({ ...p, t: p.t + 100_000 })),
    ];
    const note = findNotes(base({ durationMs: 160_000, punches })).find((n) => n.id === 'idleGap');
    expect(note).toBeDefined();
    expect((note as { seconds: number }).seconds).toBeGreaterThanOrEqual(38);
  });

  it('compares with the last round and spots a speed record', () => {
    const prev = (perMinute: number, peak = 7): HistoryEntry => ({
      id: String(perMinute),
      startedAt: '2026-12-01T10:00:00Z',
      source: 'camera',
      durationMs: 180_000,
      total: perMinute * 3,
      perMinute,
      peakSpeed: peak,
      meanSpeed: 5,
      guardDrops: 0,
      topCombo: null,
      drill: null,
    });
    expect(ids(base({ history: [prev(30)] }))).toContain('paceUp'); // 40/min now
    expect(ids(base({ history: [prev(60)] }))).toContain('paceDown');
    const fast = base({ history: [prev(40, 5), prev(40, 5), prev(40, 5)] });
    expect(ids(fast)).toContain('speedRecord'); // 6 m/s beats 5
  });

  it('coaches the drill answers', () => {
    const drill = (accuracy: number, meanReactionMs: number) => ({
      called: 10,
      hits: 0,
      accuracy,
      meanReactionMs,
      bestReactionMs: null,
    });
    expect(ids(base({ drill: drill(0.4, 600) }))).toContain('drillLow');
    expect(ids(base({ drill: drill(0.7, 1100) }))).toContain('reactionSlow');
    expect(ids(base({ drill: drill(0.9, 600) }))).toContain('drillGood');
  });

  it('shows a few notes: fixes first, at most two, and always one good thing if there is one', () => {
    const drops = [
      drop(10_000, 'lead'),
      drop(40_000, 'lead'),
      drop(70_000, 'lead'),
      drop(100_000, 'rear'),
    ];
    const notes = coachNotes(base({ drops, workoutPaceChange: -0.3, history: [] }));
    expect(notes.length).toBeLessThanOrEqual(4);
    expect(notes[0]?.tone).toBe('fix');
    expect(notes.filter((n) => n.tone === 'fix').length).toBeLessThanOrEqual(2);
    const praised = coachNotes(base());
    expect(praised.some((n) => n.tone === 'good')).toBe(true);
  });
});

describe('hands back after the punch', () => {
  const withReturns = (slowEvery: number | null) =>
    base().punches.map((p, i) => ({
      ...p,
      returnMs: slowEvery !== null && i % slowEvery === 0 ? (i % 2 ? null : 520) : 140,
    }));

  it('asks to bring the hand back when a quarter or more of punches hang out', () => {
    const note = findNotes(base({ punches: withReturns(3) })).find((n) => n.id === 'handsOut');
    expect(note).toMatchObject({ id: 'handsOut', tone: 'fix', medianMs: 140 });
    expect(note && 'share' in note ? note.share : 0).toBeCloseTo(1 / 3, 1);
  });

  it('stays quiet when the hands come back', () => {
    expect(findNotes(base({ punches: withReturns(null) })).some((n) => n.id === 'handsOut')).toBe(
      false,
    );
  });

  it('says nothing for rounds recorded before returns were measured', () => {
    expect(findNotes(base()).some((n) => n.id === 'handsOut')).toBe(false);
  });
});
