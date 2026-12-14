import { describe, expect, it } from 'vitest';
import {
  checkLesson,
  LESSON_IDS,
  LESSONS,
  lessonById,
  lessonState,
  nextLesson,
  parseProgress,
  passedCount,
  recordAttempt,
  skipLesson,
  type LessonRound,
} from './course';
import type { DrillSummary } from './drill';
import type { GuardDropEvent, HandRole, PunchEvent, PunchKind } from './types';

let id = 0;
const punch = (
  t: number,
  role: HandRole,
  kind: PunchKind = 'straight',
  returnMs: number | null = 200,
): PunchEvent => ({
  id: id++,
  t,
  side: role === 'lead' ? 'left' : 'right',
  role,
  kind,
  peakSpeed: 5,
  durationMs: 150,
  elbowAngle: 160,
  returnMs,
});
const drop = (t: number): GuardDropEvent => ({ id: id++, t, side: 'left', role: 'rear' });

/** `n` punches spread over the round, each `gap` ms after the previous one starting at 500. */
const series = (n: number, make: (t: number, i: number) => PunchEvent, gap = 2000) =>
  Array.from({ length: n }, (_, i) => make(500 + i * gap, i));

const round = (over: Partial<LessonRound> = {}): LessonRound => ({
  durationMs: 60_000,
  endedBy: 'time',
  punches: [],
  drops: [],
  drill: null,
  ...over,
});

const drill = (accuracy: number): DrillSummary => ({
  called: 10,
  hits: Math.round(10 * accuracy),
  accuracy,
  meanReactionMs: 700,
  bestReactionMs: 500,
});

describe('course', () => {
  it('has unique lessons in six levels, in order', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    expect(LESSONS.map((l) => l.id)).toEqual([...LESSON_IDS]);
    const levels = LESSONS.map((l) => l.level);
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
    expect(new Set(levels)).toEqual(new Set([1, 2, 3, 4, 5, 6]));
  });

  it('passes the jab lesson on 25 jabs that come back fast', () => {
    const r = checkLesson(
      lessonById('jab'),
      round({ punches: series(25, (t) => punch(t, 'lead')) }),
    );
    expect(r.passed).toBe(true);
    expect(r.checks.map((c) => c.ok)).toEqual([true, true, true]);
  });

  it('fails the jab lesson when most punches are crosses', () => {
    const r = checkLesson(
      lessonById('jab'),
      round({ punches: series(30, (t, i) => punch(t, i % 3 ? 'rear' : 'lead')) }),
    );
    expect(r.passed).toBe(false);
    expect(r.checks[1]?.ok).toBe(false);
  });

  it('fails on slow hands and counts a hand left out as slow', () => {
    const r = checkLesson(
      lessonById('handsHome'),
      round({ punches: series(25, (t, i) => punch(t, i % 2 ? 'rear' : 'lead', 'straight', null)) }),
    );
    const ret = r.checks.find((c) => c.goal.kind === 'return');
    expect(ret?.value).toBe(600);
    expect(r.passed).toBe(false);
  });

  it('does not block on hand return that could not be measured', () => {
    const plain = series(25, (t) => {
      const p = punch(t, 'lead');
      delete p.returnMs;
      return p;
    });
    const r = checkLesson(lessonById('handsHome'), round({ punches: plain }));
    expect(r.checks.find((c) => c.goal.kind === 'return')?.value).toBeNull();
    expect(r.passed).toBe(true);
  });

  it('counts guard drops per minute', () => {
    const r = checkLesson(
      lessonById('stance'),
      round({ punches: series(12, (t) => punch(t, 'lead')), drops: [drop(1000), drop(9000)] }),
    );
    expect(r.checks.find((c) => c.goal.kind === 'guard')?.value).toBe(2);
    expect(r.passed).toBe(false);
  });

  it('judges coach lessons by the calls answered', () => {
    expect(checkLesson(lessonById('oneTwo'), round({ drill: drill(0.7) })).passed).toBe(true);
    expect(checkLesson(lessonById('oneTwo'), round({ drill: drill(0.4) })).passed).toBe(false);
    // Without the coach (demo, video) there is nothing to judge.
    expect(checkLesson(lessonById('oneTwo'), round()).passed).toBe(false);
  });

  it('counts combinations and pace in the final round', () => {
    const punches = Array.from({ length: 60 }, (_, i) =>
      punch(1000 + Math.floor(i / 2) * 3800 + (i % 2) * 300, i % 2 ? 'rear' : 'lead'),
    );
    const r = checkLesson(lessonById('finalRound'), round({ durationMs: 120_000, punches }));
    expect(r.checks.find((c) => c.goal.kind === 'combos')?.value).toBe(30);
    expect(r.checks.find((c) => c.goal.kind === 'pace')?.value).toBe(30);
    expect(r.passed).toBe(false);
  });

  it('never passes a lesson stopped before the bell', () => {
    const r = checkLesson(
      lessonById('jab'),
      round({ endedBy: 'user', punches: series(25, (t) => punch(t, 'lead')) }),
    );
    expect(r.incomplete).toBe(true);
    expect(r.passed).toBe(false);
  });

  it('opens lessons in order; a skip opens the next one too', () => {
    let p = {};
    expect(lessonState(p, 'stance')).toBe('open');
    expect(lessonState(p, 'handsHome')).toBe('locked');
    expect(nextLesson(p)?.id).toBe('stance');
    p = recordAttempt(p, 'stance', false, new Date());
    expect(lessonState(p, 'stance')).toBe('open');
    p = recordAttempt(p, 'stance', true, new Date('2026-12-14T10:00:00Z'));
    expect(lessonState(p, 'stance')).toBe('passed');
    expect(lessonState(p, 'handsHome')).toBe('open');
    p = skipLesson(p, 'handsHome');
    expect(lessonState(p, 'handsHome')).toBe('skipped');
    expect(nextLesson(p)?.id).toBe('jab');
    expect(passedCount(p)).toBe(1);
    // A later pass replaces the skip; the first pass date stays.
    p = recordAttempt(p, 'handsHome', true, new Date());
    expect(lessonState(p, 'handsHome')).toBe('passed');
    p = recordAttempt(p, 'stance', true, new Date('2026-12-20T10:00:00Z'));
    expect(parseProgress(JSON.stringify(p)).stance).toEqual({
      passedAt: '2026-12-14T10:00:00.000Z',
      skipped: false,
      attempts: 3,
    });
  });

  it('parses stored progress defensively', () => {
    expect(parseProgress('nonsense')).toEqual({});
    expect(
      parseProgress(JSON.stringify({ jab: { passedAt: 'no', attempts: -1 }, hacked: {} })),
    ).toEqual({ jab: { passedAt: null, skipped: false, attempts: 0 } });
  });
});
