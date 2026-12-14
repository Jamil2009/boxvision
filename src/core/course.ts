/**
 * The course: six levels from stance to combinations, two or three lessons each. A lesson is
 * one timed round in front of the camera with a task and goals the app can measure (punch
 * numbers, guard drops, hand return, the coach's calls). Passing it opens the next one.
 *
 * Pure data and functions; the app runs a lesson as a one-round workout (src/ui/App.tsx) and
 * stores progress (src/app/courseStore.ts). Texts live in the i18n dictionaries by lesson id.
 */
import { findCombos, PUNCH_NUMBER } from './combos';
import type { DrillSummary } from './drill';
import type { GuardDropEvent, PunchEvent } from './types';

export type Goal =
  /** At least `count` punches; with `numbers`, only punches with those numbers count. */
  | { kind: 'punches'; count: number; numbers?: readonly number[] }
  /** At least `share` of all punches have one of these numbers. */
  | { kind: 'share'; numbers: readonly number[]; share: number }
  /** At most this many guard drops per minute. */
  | { kind: 'guard'; perMin: number }
  /** Median time for the hand to come back to the guard, at most, ms. */
  | { kind: 'return'; maxMs: number }
  /** Median punch speed, at least, m/s. */
  | { kind: 'speed'; min: number }
  /** Share of the coach's calls answered right, at least. */
  | { kind: 'drill'; accuracy: number }
  /** At least this many combinations (two or more punches in a row). */
  | { kind: 'combos'; count: number }
  /** At least this many punches per minute. */
  | { kind: 'pace'; perMin: number };

export interface Lesson {
  id: LessonId;
  /** 1–6. */
  level: number;
  /** Punch numbers the demo throws, in order, on a loop; empty: guard and footwork only. */
  demo: readonly number[];
  lengthSec: number;
  /** The coach calls these combinations during the lesson; null: practice on your own. */
  calls: readonly (readonly number[])[] | null;
  goals: readonly Goal[];
}

export const LESSON_IDS = [
  'stance',
  'handsHome',
  'jab',
  'doubleJab',
  'fastJab',
  'cross',
  'oneTwo',
  'oneTwoFree',
  'leadHook',
  'oneTwoThree',
  'rearHook',
  'uppercuts',
  'uppercutCombo',
  'coachCombos',
  'finalRound',
] as const;
export type LessonId = (typeof LESSON_IDS)[number];

export const LEVEL_COUNT = 6;

export const LESSONS: readonly Lesson[] = [
  // 1 · Stance and guard
  {
    id: 'stance',
    level: 1,
    demo: [1],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 10 },
      { kind: 'guard', perMin: 1 },
    ],
  },
  {
    id: 'handsHome',
    level: 1,
    demo: [1, 2],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 20 },
      { kind: 'return', maxMs: 350 },
      { kind: 'guard', perMin: 1 },
    ],
  },
  // 2 · Jab
  {
    id: 'jab',
    level: 2,
    demo: [1],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 20, numbers: [1] },
      { kind: 'share', numbers: [1], share: 0.7 },
      { kind: 'return', maxMs: 350 },
    ],
  },
  {
    id: 'doubleJab',
    level: 2,
    demo: [1, 1],
    lengthSec: 60,
    calls: [[1], [1, 1]],
    goals: [{ kind: 'drill', accuracy: 0.6 }],
  },
  {
    id: 'fastJab',
    level: 2,
    demo: [1],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 30, numbers: [1] },
      { kind: 'speed', min: 4 },
      { kind: 'guard', perMin: 1.5 },
    ],
  },
  // 3 · Cross and the one-two
  {
    id: 'cross',
    level: 3,
    demo: [2],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 20, numbers: [2] },
      { kind: 'share', numbers: [2], share: 0.6 },
      { kind: 'return', maxMs: 350 },
    ],
  },
  {
    id: 'oneTwo',
    level: 3,
    demo: [1, 2],
    lengthSec: 60,
    calls: [[1, 2], [1], [2], [1, 2]],
    goals: [{ kind: 'drill', accuracy: 0.6 }],
  },
  {
    id: 'oneTwoFree',
    level: 3,
    demo: [1, 2],
    lengthSec: 90,
    calls: null,
    goals: [
      { kind: 'combos', count: 12 },
      { kind: 'guard', perMin: 1 },
    ],
  },
  // 4 · Hooks
  {
    id: 'leadHook',
    level: 4,
    demo: [3],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 15, numbers: [3] },
      { kind: 'share', numbers: [3], share: 0.4 },
    ],
  },
  {
    id: 'oneTwoThree',
    level: 4,
    demo: [1, 2, 3],
    lengthSec: 60,
    calls: [
      [1, 2, 3],
      [1, 2],
      [1, 2, 3],
    ],
    goals: [{ kind: 'drill', accuracy: 0.5 }],
  },
  {
    id: 'rearHook',
    level: 4,
    demo: [4],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 15, numbers: [4] },
      { kind: 'share', numbers: [4], share: 0.4 },
    ],
  },
  // 5 · Uppercuts
  {
    id: 'uppercuts',
    level: 5,
    demo: [5, 6],
    lengthSec: 60,
    calls: null,
    goals: [
      { kind: 'punches', count: 15, numbers: [5, 6] },
      { kind: 'share', numbers: [5, 6], share: 0.4 },
    ],
  },
  {
    id: 'uppercutCombo',
    level: 5,
    demo: [6, 3, 2],
    lengthSec: 60,
    calls: [
      [6, 3, 2],
      [5, 2],
      [1, 6, 3],
    ],
    goals: [{ kind: 'drill', accuracy: 0.5 }],
  },
  // 6 · Combinations
  {
    id: 'coachCombos',
    level: 6,
    demo: [1, 2, 3, 2],
    lengthSec: 90,
    calls: [
      [1, 2, 3],
      [1, 2, 3, 2],
      [3, 2],
      [1, 6, 3],
      [5, 2],
      [2, 3, 2],
      [1, 1, 2, 3],
      [1, 2, 5, 2],
    ],
    goals: [{ kind: 'drill', accuracy: 0.6 }],
  },
  {
    id: 'finalRound',
    level: 6,
    demo: [1, 2, 3, 2],
    lengthSec: 120,
    calls: null,
    goals: [
      { kind: 'pace', perMin: 50 },
      { kind: 'combos', count: 20 },
      { kind: 'guard', perMin: 1 },
      { kind: 'return', maxMs: 350 },
    ],
  },
];

export const lessonById = (id: LessonId): Lesson =>
  LESSONS.find((l) => l.id === id) ?? (LESSONS[0] as Lesson);

export const lessonsOfLevel = (level: number): Lesson[] => LESSONS.filter((l) => l.level === level);

/** What the round of a lesson gave. */
export interface LessonRound {
  durationMs: number;
  endedBy: 'time' | 'user' | 'error';
  punches: readonly PunchEvent[];
  drops: readonly GuardDropEvent[];
  drill: DrillSummary | null;
}

export interface GoalCheck {
  goal: Goal;
  /** The measured value in the goal's own unit (share 0–1, ms, m/s, per minute, count). */
  value: number | null;
  ok: boolean;
}

export interface LessonResult {
  lessonId: LessonId;
  passed: boolean;
  /** Stopped before the bell: nothing counts. */
  incomplete: boolean;
  checks: GoalCheck[];
}

/** Fewer punches than this and a share or a median says nothing. */
const MIN_FOR_SHARE = 5;

const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? null) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
};

const numberOf = (p: PunchEvent): number => PUNCH_NUMBER[p.role][p.kind];

/** A hand that never came back counts as this slow, ms (as in the test). */
const HANG_MS = 600;

export function checkGoal(goal: Goal, r: LessonRound): GoalCheck {
  const minutes = r.durationMs / 60_000;
  switch (goal.kind) {
    case 'punches': {
      const n = goal.numbers
        ? r.punches.filter((p) => goal.numbers?.includes(numberOf(p))).length
        : r.punches.length;
      return { goal, value: n, ok: n >= goal.count };
    }
    case 'share': {
      if (r.punches.length < MIN_FOR_SHARE) return { goal, value: null, ok: false };
      const share =
        r.punches.filter((p) => goal.numbers.includes(numberOf(p))).length / r.punches.length;
      return { goal, value: share, ok: share >= goal.share };
    }
    case 'guard': {
      const perMin = minutes > 0 ? r.drops.length / minutes : 0;
      return { goal, value: perMin, ok: perMin <= goal.perMin };
    }
    case 'return': {
      const returns = r.punches.flatMap((p) =>
        p.returnMs === undefined ? [] : [p.returnMs ?? HANG_MS],
      );
      const m = returns.length >= MIN_FOR_SHARE ? median(returns) : null;
      // Not measured (arms out of view): the goal can't be judged, so it doesn't block.
      return { goal, value: m, ok: m === null || m <= goal.maxMs };
    }
    case 'speed': {
      const m = median(r.punches.map((p) => p.peakSpeed));
      return { goal, value: m, ok: m !== null && m >= goal.min };
    }
    case 'drill': {
      const d = r.drill;
      const acc = d && d.called >= 3 ? d.accuracy : null;
      return { goal, value: acc, ok: acc !== null && acc >= goal.accuracy };
    }
    case 'combos': {
      const n = findCombos(r.punches).length;
      return { goal, value: n, ok: n >= goal.count };
    }
    case 'pace': {
      const pace = minutes > 0 ? r.punches.length / minutes : 0;
      return { goal, value: pace, ok: pace >= goal.perMin };
    }
  }
}

/** Checks a finished lesson round against every goal of the lesson. */
export function checkLesson(lesson: Lesson, r: LessonRound): LessonResult {
  const incomplete = r.endedBy !== 'time';
  const checks = lesson.goals.map((g) => checkGoal(g, r));
  return {
    lessonId: lesson.id,
    passed: !incomplete && checks.every((c) => c.ok),
    incomplete,
    checks,
  };
}

// ── Progress ────────────────────────────────────────────────────────────────────

export interface LessonProgress {
  /** ISO time of the first pass; null: not passed yet. */
  passedAt: string | null;
  /** Skipped on purpose (it still opens the next lesson). */
  skipped: boolean;
  attempts: number;
}

export type CourseProgress = Partial<Record<LessonId, LessonProgress>>;

const done = (p: CourseProgress, id: LessonId): boolean => {
  const e = p[id];
  return Boolean(e && (e.passedAt !== null || e.skipped));
};

export type LessonState = 'passed' | 'skipped' | 'open' | 'locked';

/** Lessons open in order: one is open when every lesson before it is passed or skipped. */
export function lessonState(p: CourseProgress, id: LessonId): LessonState {
  const e = p[id];
  if (e?.passedAt) return 'passed';
  if (e?.skipped) return 'skipped';
  const index = LESSONS.findIndex((l) => l.id === id);
  return LESSONS.slice(0, index).every((l) => done(p, l.id)) ? 'open' : 'locked';
}

/** The first lesson not passed or skipped: what to do next; null when the course is done. */
export function nextLesson(p: CourseProgress): Lesson | null {
  return LESSONS.find((l) => !done(p, l.id)) ?? null;
}

export function passedCount(p: CourseProgress): number {
  return LESSONS.filter((l) => p[l.id]?.passedAt).length;
}

/** Records an attempt; a pass is kept forever (the first pass date). */
export function recordAttempt(
  p: CourseProgress,
  id: LessonId,
  passed: boolean,
  at: Date,
): CourseProgress {
  const e = p[id] ?? { passedAt: null, skipped: false, attempts: 0 };
  return {
    ...p,
    [id]: {
      passedAt: e.passedAt ?? (passed ? at.toISOString() : null),
      skipped: e.skipped && !passed,
      attempts: e.attempts + 1,
    },
  };
}

export function skipLesson(p: CourseProgress, id: LessonId): CourseProgress {
  const e = p[id] ?? { passedAt: null, skipped: false, attempts: 0 };
  return { ...p, [id]: { ...e, skipped: e.passedAt === null } };
}

/** Parses stored progress, keeping only known lessons with valid fields. */
export function parseProgress(raw: string | null): CourseProgress {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null) return {};
  const r = data as Record<string, unknown>;
  const out: CourseProgress = {};
  for (const id of LESSON_IDS) {
    const e = r[id] as Record<string, unknown> | null | undefined;
    if (typeof e !== 'object' || e === null) continue;
    const passedAt =
      typeof e.passedAt === 'string' && !Number.isNaN(Date.parse(e.passedAt)) ? e.passedAt : null;
    const attempts =
      typeof e.attempts === 'number' && Number.isInteger(e.attempts) && e.attempts >= 0
        ? Math.min(e.attempts, 100_000)
        : 0;
    out[id] = { passedAt, skipped: e.skipped === true && passedAt === null, attempts };
  }
  return out;
}
