import { describe, expect, it } from 'vitest';
import {
  addAssessment,
  assess,
  levelOf,
  nextLevel,
  parseAssessments,
  programFor,
  retestDue,
  scale,
  weakestSkill,
  type TestRound,
} from './assessment';
import type { DrillSummary } from './drill';
import type { GuardDropEvent, HandRole, PunchEvent } from './types';

let id = 0;
const punch = (t: number, role: HandRole, speed: number, returnMs?: number | null): PunchEvent => ({
  id: id++,
  t,
  side: role === 'lead' ? 'left' : 'right',
  role,
  kind: 'straight',
  peakSpeed: speed,
  durationMs: 150,
  elbowAngle: 160,
  ...(returnMs === undefined ? {} : { returnMs }),
});
const drop = (t: number): GuardDropEvent => ({ id: id++, t, side: 'left', role: 'rear' });

/** `n` punches spread over a minute, in 1-2 pairs 300 ms apart. */
function punches(n: number, speed: number, returnMs?: number | null): PunchEvent[] {
  const step = 60_000 / n;
  return Array.from({ length: n }, (_, i) =>
    punch(i % 2 ? (i - 1) * step + 300 : i * step, i % 2 ? 'rear' : 'lead', speed, returnMs),
  );
}

const drill = (accuracy: number, reaction: number | null): DrillSummary => ({
  called: 12,
  hits: Math.round(12 * accuracy),
  accuracy,
  meanReactionMs: reaction,
  bestReactionMs: reaction,
});

const round = (over: Partial<TestRound> = {}): TestRound => ({
  durationMs: 60_000,
  endedBy: 'time',
  punches: punches(60, 6, 200),
  drops: [],
  drill: null,
  ...over,
});

const day = new Date('2026-12-14T10:00:00Z');

describe('BoxVision Test', () => {
  it('scales between two anchors in either direction', () => {
    expect(scale(6, 3, 9)).toBe(50);
    expect(scale(1, 3, 9)).toBe(0);
    expect(scale(20, 3, 9)).toBe(100);
    expect(scale(2, 4, 0)).toBe(50);
  });

  it('scores a strong test high and a weak one low', () => {
    const strong = assess(
      [
        round({ punches: punches(60, 8.5, 150) }),
        round({ drill: drill(0.95, 550) }),
        round({ punches: punches(140, 7, 150) }),
      ],
      day,
    );
    const weak = assess(
      [
        round({ punches: punches(20, 3.2, 500), drops: [0, 1, 2, 3].map((i) => drop(i * 1e4)) }),
        round({ punches: punches(20, 3.2, null), drill: drill(0.2, 1400) }),
        round({ punches: punches(25, 3, 500) }),
      ],
      day,
    );
    expect(strong?.overall).toBeGreaterThanOrEqual(75);
    expect(strong?.level).toBe('elite');
    expect(weak?.overall).toBeLessThan(35);
    expect(weak?.level).toBe('beginner');
  });

  it('turns guard drops per minute into the guard score', () => {
    const a = assess(
      [round({ drops: [drop(1000), drop(2000), drop(3000)] }), round(), round()],
      day,
    );
    // 3 drops in 3 minutes = 1 a minute = 75.
    expect(a?.raw.dropsPerMin).toBe(1);
    expect(a?.scores.guard).toBe(75);
  });

  it('counts a hand that never came back as slow', () => {
    const a = assess(
      [round({ punches: punches(60, 6, null) }), round({ punches: [] }), round({ punches: [] })],
      day,
    );
    expect(a?.raw.returnMs).toBe(600);
    expect(a?.scores.return).toBe(0);
  });

  it('leaves hand return unmeasured when the rounds have no return times', () => {
    const plain = round({ punches: punches(60, 6) });
    const a = assess([plain, plain, plain], day);
    expect(a?.scores.return).toBeNull();
    expect(a?.overall).toBeGreaterThan(0);
  });

  it('uses the coach drill for combinations, else the share thrown in combinations', () => {
    const withCoach = assess([round(), round({ drill: drill(0.8, 1000) }), round()], day);
    expect(withCoach?.scores.combos).toBe(Math.round(0.75 * 80 + 0.25 * 50));
    const without = assess([round(), round(), round()], day);
    // Every punch is in a 1-2: the share is 1, the top of the scale.
    expect(without?.raw.comboShare).toBe(1);
    expect(without?.scores.combos).toBe(100);
  });

  it('rewards a pace that holds to the bell', () => {
    const steady = assess([round(), round(), round({ punches: punches(90, 6, 200) })], day);
    const fading = assess(
      [
        round(),
        round(),
        round({
          punches: [
            ...punches(60, 6, 200).filter((p) => p.t < 20_000),
            ...punches(30, 6, 200),
          ].filter((p) => p.t < 20_000 || p.t >= 40_000),
        }),
      ],
      day,
    );
    expect(steady?.raw.hold).toBe(1);
    expect(fading?.raw.hold).toBeLessThan(1);
    expect(steady?.scores.pace).toBeGreaterThan(fading?.scores.pace ?? 100);
  });

  it('refuses an incomplete test', () => {
    expect(assess([round(), round()], day)).toBeNull();
    expect(assess([round(), round({ endedBy: 'user' }), round()], day)).toBeNull();
    const empty = round({ punches: [] });
    expect(assess([empty, empty, round({ punches: punches(4, 6) })], day)).toBeNull();
  });

  it('names levels and the points to the next one', () => {
    expect(levelOf(0)).toBe('beginner');
    expect(levelOf(35)).toBe('amateur');
    expect(levelOf(74)).toBe('advanced');
    expect(levelOf(90)).toBe('elite');
    expect(nextLevel(50)).toEqual({ level: 'advanced', points: 5 });
    expect(nextLevel(80)).toBeNull();
  });

  it('picks the weakest skill and a program for it', () => {
    const a = assess(
      [round({ drops: Array.from({ length: 12 }, (_, i) => drop(i * 4000)) }), round(), round()],
      day,
    );
    expect(a && weakestSkill(a)).toBe('guard');
    expect(programFor('guard')).toBe('fundamentals');
    expect(programFor('pace')).toBe('endurance');
    expect(programFor('speed')).toBe('intervals');
  });

  it('asks for a retest after two weeks', () => {
    const a = assess([round(), round(), round()], day);
    expect(retestDue(null, day).due).toBe(true);
    expect(retestDue(a, new Date('2026-12-20T10:00:00Z'))).toEqual({ days: 6, due: false });
    expect(retestDue(a, new Date('2026-12-28T10:00:00Z')).due).toBe(true);
  });

  it('stores and parses results, rejecting forged ones', () => {
    const a = assess([round(), round(), round()], day);
    if (!a) throw new Error('no result');
    const list = addAssessment([], a);
    const parsed = parseAssessments(JSON.stringify(list));
    expect(parsed).toEqual(list);
    const forged = { ...a, id: 'x', overall: 900 };
    expect(parseAssessments(JSON.stringify([forged]))).toEqual([]);
    expect(parseAssessments('not json')).toEqual([]);
    // The level is recomputed, not trusted.
    expect(
      parseAssessments(JSON.stringify([{ ...a, level: 'elite', overall: 10 }]))[0]?.level,
    ).toBe('beginner');
  });
});
