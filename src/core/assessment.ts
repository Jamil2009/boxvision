/**
 * The BoxVision Test: three one-minute rounds that turn into five skill scores (0–100), an
 * overall score and a level. Retaken every two weeks, it is the number the athlete trains to
 * move. Pure functions; the app runs the rounds (src/ui/App.tsx) and stores the results
 * (src/app/assessmentStore.ts).
 *
 * Every score is a straight line between two anchors ("worst" → 0, "good" → 100), clamped, so a
 * coach can read each rule and argue with the numbers. The anchors come from the labelled
 * footage (docs/validation-2026-12-01.md) and the coach's notes thresholds (coachNotes.ts).
 */
import { findCombos } from './combos';
import type { DrillSummary } from './drill';
import type { GuardDropEvent, PunchEvent } from './types';

export const SKILLS = ['guard', 'speed', 'return', 'combos', 'pace'] as const;
export type Skill = (typeof SKILLS)[number];

export const LEVELS = ['beginner', 'amateur', 'advanced', 'elite'] as const;
export type Level = (typeof LEVELS)[number];

/** Lowest overall score of each level. */
export const LEVEL_FLOOR: Record<Level, number> = {
  beginner: 0,
  amateur: 35,
  advanced: 55,
  elite: 75,
};

/** Retake the test after this many days: two weeks is enough for the numbers to move. */
export const RETEST_DAYS = 14;
/** A test with fewer punches than this measured nothing. */
export const MIN_TEST_PUNCHES = 10;
/** Test results kept on the device. */
export const MAX_ASSESSMENTS = 200;

/** One round of the test as it was thrown. */
export interface TestRound {
  durationMs: number;
  /** 'time': ran its full length. Anything else and the test is incomplete. */
  endedBy: 'time' | 'user' | 'error';
  punches: readonly PunchEvent[];
  drops: readonly GuardDropEvent[];
  drill: DrillSummary | null;
}

/** The measurements behind the scores, shown so the athlete can see where a number comes from. */
export interface AssessmentRaw {
  /** Guard drops per minute over the whole test. */
  dropsPerMin: number;
  /** Median peak speed in the speed round, m/s. */
  speed: number | null;
  /** Median time for the hand to come back to the guard, ms; hanging hands count as slow. */
  returnMs: number | null;
  /** Share of the coach's combinations answered right, 0–1; null without the coach. */
  comboAccuracy: number | null;
  /** Mean reaction to the coach's call, ms. */
  reactionMs: number | null;
  /** Share of punches thrown in combinations of two or more (used without the coach). */
  comboShare: number;
  /** Punches per minute in the pace round. */
  pace: number;
  /** Punches in the last third of the pace round ÷ the first third. */
  hold: number | null;
}

export interface Assessment {
  id: string;
  /** ISO time the test started. */
  takenAt: string;
  /** Null: the skill couldn't be measured in this test. */
  scores: Record<Skill, number | null>;
  overall: number;
  level: Level;
  raw: AssessmentRaw;
}

/** 0 at `zero`, 100 at `full`, straight line between, clamped. Works in either direction. */
export function scale(value: number, zero: number, full: number): number {
  const x = (value - zero) / (full - zero);
  return Math.round(100 * Math.min(1, Math.max(0, x)));
}

const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? null) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
};

/** A hand that never came back counts as this slow, ms. */
const HANG_MS = 600;

export function levelOf(overall: number): Level {
  let level: Level = 'beginner';
  for (const l of LEVELS) if (overall >= LEVEL_FLOOR[l]) level = l;
  return level;
}

/** The next level and how many points it needs; null at the top. */
export function nextLevel(overall: number): { level: Level; points: number } | null {
  const next = LEVELS.find((l) => LEVEL_FLOOR[l] > overall);
  return next ? { level: next, points: LEVEL_FLOOR[next] - overall } : null;
}

/**
 * Scores a finished test: round 1 speed, round 2 the coach's combinations, round 3 all-out pace.
 * Null when the test wasn't completed (a round stopped early, or too few punches to measure).
 */
export function assess(rounds: readonly TestRound[], takenAt: Date): Assessment | null {
  const [speedRound, comboRound, paceRound] = rounds;
  if (!speedRound || !comboRound || !paceRound || rounds.length !== 3) return null;
  if (rounds.some((r) => r.endedBy !== 'time' || r.durationMs <= 0)) return null;
  const all = rounds.flatMap((r) => r.punches);
  if (all.length < MIN_TEST_PUNCHES) return null;

  // Guard: drops per minute, all three rounds. 0 a minute is a closed guard; 4 is wide open.
  const minutes = rounds.reduce((s, r) => s + r.durationMs, 0) / 60_000;
  const dropsPerMin = rounds.reduce((s, r) => s + r.drops.length, 0) / minutes;
  const guard = scale(dropsPerMin, 4, 0);

  // Speed: the median, not the peak, so one jumpy frame doesn't make a record.
  const speedMedian = median(speedRound.punches.map((p) => p.peakSpeed));
  const speed = speedMedian === null ? null : scale(speedMedian, 3, 9);

  // Hand return: measured on the 0.12–0.15 s real punches return in; 0.45 s is hanging out.
  const returns = all.flatMap((p) =>
    p.returnMs === undefined ? [] : [p.returnMs === null ? HANG_MS : p.returnMs],
  );
  const returnMedian = returns.length >= 5 ? median(returns) : null;
  const handReturn = returnMedian === null ? null : scale(returnMedian, 450, 150);

  // Combinations: the coach's calls when they ran, otherwise how much is thrown in combinations.
  const drill = comboRound.drill;
  const comboAccuracy = drill && drill.called >= 3 ? drill.accuracy : null;
  const reactionMs = drill?.meanReactionMs ?? null;
  const inCombos = rounds
    .flatMap((r) => findCombos(r.punches))
    .reduce((s, c) => s + c.numbers.length, 0);
  const comboShare = all.length > 0 ? inCombos / all.length : 0;
  const combos =
    comboAccuracy !== null
      ? Math.round(
          0.75 * comboAccuracy * 100 +
            0.25 * (reactionMs === null ? 0 : scale(reactionMs, 1500, 500)),
        )
      : scale(comboShare, 0.1, 0.7);

  // Pace: punches a minute in the last round, and whether it held to the bell.
  const pace = paceRound.punches.length / (paceRound.durationMs / 60_000);
  const third = paceRound.durationMs / 3;
  const first = paceRound.punches.filter((p) => p.t < third).length;
  const last = paceRound.punches.filter((p) => p.t >= 2 * third).length;
  const hold = first >= 3 ? last / first : null;
  const paceScore = Math.round(
    0.7 * scale(pace, 30, 150) + 0.3 * (hold === null ? 0 : scale(hold, 0.6, 1)),
  );

  const scores: Record<Skill, number | null> = {
    guard,
    speed,
    return: handReturn,
    combos,
    pace: paceScore,
  };
  const measured = SKILLS.flatMap((s) => (scores[s] === null ? [] : [scores[s]]));
  const overall = Math.round(measured.reduce((a, b) => a + b, 0) / measured.length);
  return {
    id: String(takenAt.getTime()),
    takenAt: takenAt.toISOString(),
    scores,
    overall,
    level: levelOf(overall),
    raw: {
      dropsPerMin: Math.round(dropsPerMin * 10) / 10,
      speed: speedMedian === null ? null : Math.round(speedMedian * 10) / 10,
      returnMs: returnMedian === null ? null : Math.round(returnMedian),
      comboAccuracy,
      reactionMs: reactionMs === null ? null : Math.round(reactionMs),
      comboShare: Math.round(comboShare * 100) / 100,
      pace: Math.round(pace),
      hold: hold === null ? null : Math.round(hold * 100) / 100,
    },
  };
}

/** The lowest-scoring measured skill: what to work on until the next test. */
export function weakestSkill(a: Assessment): Skill {
  let weakest: Skill = 'guard';
  let low = Infinity;
  for (const s of SKILLS) {
    const v = a.scores[s];
    if (v !== null && v < low) {
      low = v;
      weakest = s;
    }
  }
  return weakest;
}

/** The program that trains a skill (ids from programs.ts). */
export function programFor(skill: Skill): 'fundamentals' | 'classic' | 'endurance' | 'intervals' {
  switch (skill) {
    case 'guard':
    case 'return':
      return 'fundamentals';
    case 'combos':
      return 'classic';
    case 'speed':
      return 'intervals';
    case 'pace':
      return 'endurance';
  }
}

/** Whole days since the test, and whether it's time to take it again. */
export function retestDue(a: Assessment | null, now: Date): { days: number; due: boolean } {
  if (!a) return { days: 0, due: true };
  const days = Math.floor((now.getTime() - Date.parse(a.takenAt)) / 86_400_000);
  return { days, due: days >= RETEST_DAYS };
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const inRange = (v: unknown, lo: number, hi: number): v is number => num(v) && v >= lo && v <= hi;
const optRange = (v: unknown, lo: number, hi: number): v is number | null =>
  v === null || inRange(v, lo, hi);

/** Rebuilds one stored or imported result field by field; anything implausible is dropped. */
function clean(e: unknown): Assessment | null {
  if (typeof e !== 'object' || e === null) return null;
  const r = e as Record<string, unknown>;
  const s = r.scores as Record<string, unknown> | null | undefined;
  const raw = r.raw as Record<string, unknown> | null | undefined;
  if (
    typeof r.id !== 'string' ||
    r.id.length > 40 ||
    typeof r.takenAt !== 'string' ||
    Number.isNaN(Date.parse(r.takenAt)) ||
    !inRange(r.overall, 0, 100) ||
    typeof s !== 'object' ||
    s === null ||
    typeof raw !== 'object' ||
    raw === null ||
    !SKILLS.every((k) => optRange(s[k], 0, 100)) ||
    !inRange(raw.dropsPerMin, 0, 1000) ||
    !optRange(raw.speed, 0, 30) ||
    !optRange(raw.returnMs, 0, 10_000) ||
    !optRange(raw.comboAccuracy, 0, 1) ||
    !optRange(raw.reactionMs, 0, 10_000) ||
    !inRange(raw.comboShare, 0, 1) ||
    !inRange(raw.pace, 0, 400) ||
    !optRange(raw.hold, 0, 100)
  ) {
    return null;
  }
  const scores = Object.fromEntries(SKILLS.map((k) => [k, s[k]])) as Record<Skill, number | null>;
  return {
    id: r.id,
    takenAt: r.takenAt,
    scores,
    overall: r.overall,
    level: levelOf(r.overall),
    raw: {
      dropsPerMin: raw.dropsPerMin,
      speed: raw.speed,
      returnMs: raw.returnMs,
      comboAccuracy: raw.comboAccuracy,
      reactionMs: raw.reactionMs,
      comboShare: raw.comboShare,
      pace: raw.pace,
      hold: raw.hold,
    },
  };
}

/** Parses stored results, newest first, dropping anything malformed. */
export function parseAssessments(raw: string | null): Assessment[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data
    .flatMap((e) => {
      const c = clean(e);
      return c ? [c] : [];
    })
    .sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt));
}

/** Adds a result (replacing one with the same id), newest first, capped. */
export function addAssessment(list: readonly Assessment[], a: Assessment): Assessment[] {
  return [a, ...list.filter((x) => x.id !== a.id)]
    .sort((x, y) => Date.parse(y.takenAt) - Date.parse(x.takenAt))
    .slice(0, MAX_ASSESSMENTS);
}
