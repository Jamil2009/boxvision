/**
 * Workout programs: what a coach writes on the whiteboard. Each round has a focus, and pace
 * rounds get a number to hit that comes from the athlete's own history, not a generic table,
 * so the same program is hard for a beginner and for a pro.
 *
 * Pure data and functions; the app runs them (src/ui/App.tsx).
 */
import type { LessonId } from './course';
import type { DrillLevel } from './drill';
import type { HistoryEntry } from './history';

export type RoundFocus =
  /** Shadow boxing at your own rhythm: warm-up, technique. */
  | { kind: 'free' }
  /** The coach calls combinations (live camera). */
  | { kind: 'combos'; level: DrillLevel }
  /** Hit a pace: the athlete's usual pace times `factor`. */
  | { kind: 'pace'; factor: number }
  /** Keep at least `share` of the pace of the program's first round: conditioning. */
  | { kind: 'hold'; share: number }
  /** The test's first round: straight punches at full speed, back to the guard. */
  | { kind: 'speed' }
  /** The test's last round: everything you have, non-stop to the bell. */
  | { kind: 'burst' }
  /** A lesson of the course (core/course.ts). */
  | { kind: 'lesson'; id: LessonId };

export interface RoundPlan {
  lengthSec: number;
  focus: RoundFocus;
}

export interface Program {
  id: Exclude<ProgramId, 'auto'> | 'test' | 'lesson';
  restSec: number;
  rounds: readonly RoundPlan[];
}

export const PROGRAM_IDS = [
  'auto',
  'custom',
  'fundamentals',
  'classic',
  'endurance',
  'intervals',
] as const;
export type ProgramId = (typeof PROGRAM_IDS)[number];

const free: RoundFocus = { kind: 'free' };
const repeat = (n: number, plan: RoundPlan): RoundPlan[] => Array.from({ length: n }, () => plan);

export const PROGRAMS: Record<Exclude<ProgramId, 'custom' | 'auto'>, Program> = {
  /** Beginner: warm up, then the basic combinations called by the coach. */
  fundamentals: {
    id: 'fundamentals',
    restSec: 60,
    rounds: [
      { lengthSec: 120, focus: free },
      { lengthSec: 120, focus: { kind: 'combos', level: 'basic' } },
      { lengthSec: 120, focus: { kind: 'combos', level: 'basic' } },
    ],
  },
  /** A classic session: technique, combinations, then a pace round above your usual. */
  classic: {
    id: 'classic',
    restSec: 60,
    rounds: [
      { lengthSec: 180, focus: free },
      { lengthSec: 180, focus: { kind: 'combos', level: 'advanced' } },
      { lengthSec: 180, focus: { kind: 'pace', factor: 1.1 } },
    ],
  },
  /** Six championship rounds; from round 2 on, hold 90 % of the first round's pace. */
  endurance: {
    id: 'endurance',
    restSec: 60,
    rounds: [
      { lengthSec: 180, focus: free },
      ...repeat(5, { lengthSec: 180, focus: { kind: 'hold', share: 0.9 } }),
    ],
  },
  /** Short all-out bursts: well above your usual pace, equal rest. */
  intervals: {
    id: 'intervals',
    restSec: 30,
    rounds: repeat(8, { lengthSec: 30, focus: { kind: 'pace', factor: 1.3 } }),
  },
};

/**
 * The BoxVision Test (core/assessment.ts): one minute each of speed, the coach's basic
 * combinations and all-out pace, with 30 s rest. Short on purpose, so it is retaken.
 */
export const TEST_PROGRAM: Program = {
  id: 'test',
  restSec: 30,
  rounds: [
    { lengthSec: 60, focus: { kind: 'speed' } },
    { lengthSec: 60, focus: { kind: 'combos', level: 'basic' } },
    { lengthSec: 60, focus: { kind: 'burst' } },
  ],
};

/** The plan for "custom": the athlete's own rounds × length, all free. */
export function customProgram(rounds: number, lengthSec: number, restSec: number): Program {
  return { id: 'custom', restSec, rounds: repeat(rounds, { lengthSec, focus: free }) };
}

/** Pace used when the athlete has no saved camera rounds yet, punches per minute. */
export const DEFAULT_PACE = 45;
/** Rounds used for "your usual pace": the most recent ones, so it follows your form. */
export const PACE_SAMPLE = 10;
/** Rounds shorter than this say little about a sustainable pace, ms. */
const MIN_PACE_ROUND_MS = 60_000;

/**
 * The athlete's usual pace: the median over their recent full-length camera rounds. The
 * median, because one lazy or one frantic round shouldn't move the target.
 */
export function usualPace(history: readonly HistoryEntry[]): number | null {
  const paces = history
    .filter((e) => e.source === 'camera' && e.durationMs >= MIN_PACE_ROUND_MS && e.total > 0)
    .slice(0, PACE_SAMPLE)
    .map((e) => e.perMinute)
    .sort((a, b) => a - b);
  if (paces.length === 0) return null;
  const mid = Math.floor(paces.length / 2);
  return paces.length % 2 ? (paces[mid] ?? null) : ((paces[mid - 1] ?? 0) + (paces[mid] ?? 0)) / 2;
}

/**
 * The pace to hit in a round, punches per minute, or null when the round has no number.
 * `firstRoundPace` is the pace actually thrown in round 1 of this workout.
 */
export function targetPace(
  focus: RoundFocus,
  usual: number | null,
  firstRoundPace: number | null,
): number | null {
  if (focus.kind === 'pace') return Math.round((usual ?? DEFAULT_PACE) * focus.factor);
  if (focus.kind === 'hold' && firstRoundPace !== null && firstRoundPace > 0) {
    return Math.round(firstRoundPace * focus.share);
  }
  return null;
}

/** A target counts as met within one punch per minute: the count itself isn't that exact. */
export const metTarget = (pace: number, target: number): boolean => pace >= target - 1;

export const programDurationSec = (p: Program): number =>
  p.rounds.reduce((s, r) => s + r.lengthSec, 0) + p.restSec * Math.max(0, p.rounds.length - 1);

/** Why the automatic mode chose a program; the UI turns it into a sentence. */
export type Recommendation =
  | { id: 'fundamentals'; reason: 'new'; fullRounds: number }
  | { id: 'fundamentals'; reason: 'combosLow'; accuracy: number }
  | { id: 'endurance'; reason: 'fade'; drop: number }
  | { id: 'classic'; reason: 'combosGood'; accuracy: number }
  | { id: 'intervals'; reason: 'steady'; drop: number }
  | { id: 'classic'; reason: 'balanced' };

/** Full rounds needed before the history says anything about the athlete. */
export const MIN_ROUNDS_FOR_AUTO = 3;
/** A gap longer than this between rounds starts a new session (workout), ms. */
const SESSION_GAP_MS = 15 * 60_000;
const RECENT_SESSIONS = 5;

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
};

/**
 * Automatic mode: picks today's program from the athlete's own rounds, with a reason that can
 * be shown. Deliberately simple rules a coach would recognise, not a black box:
 * 1. not enough full rounds yet → Fundamentals;
 * 2. called combinations mostly missed → Fundamentals (technique first);
 * 3. pace fades 15 %+ from first to last round → Endurance;
 * 4. combinations mostly landed → Classic (advanced combinations);
 * 5. pace holds → Speed intervals; otherwise Classic.
 */
export function recommendProgram(history: readonly HistoryEntry[]): Recommendation {
  const full = history
    .filter((e) => e.durationMs >= MIN_PACE_ROUND_MS && e.total > 0)
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  if (full.length < MIN_ROUNDS_FOR_AUTO) {
    return { id: 'fundamentals', reason: 'new', fullRounds: full.length };
  }

  const drills = full.slice(-10).flatMap((e) => (e.drill && e.drill.called > 0 ? [e.drill] : []));
  const accuracy =
    drills.length > 0
      ? drills.reduce((s, d) => s + d.accuracy * d.called, 0) /
        drills.reduce((s, d) => s + d.called, 0)
      : null;
  if (accuracy !== null && accuracy < 0.6) {
    return { id: 'fundamentals', reason: 'combosLow', accuracy };
  }

  // Sessions: rounds close together in time. The fade is last round's pace vs the first's.
  const sessions: HistoryEntry[][] = [];
  for (const e of full) {
    const current = sessions[sessions.length - 1];
    const prev = current?.[current.length - 1];
    if (current && prev && Date.parse(e.startedAt) - Date.parse(prev.startedAt) < SESSION_GAP_MS) {
      current.push(e);
    } else {
      sessions.push([e]);
    }
  }
  const fades = sessions
    .filter((s) => s.length >= 2)
    .slice(-RECENT_SESSIONS)
    .flatMap((s) => {
      const first = s[0];
      const last = s[s.length - 1];
      return first && last && first.perMinute > 0 ? [last.perMinute / first.perMinute - 1] : [];
    });
  const drop = fades.length > 0 ? median(fades) : null;
  if (drop !== null && drop <= -0.15) return { id: 'endurance', reason: 'fade', drop };
  if (accuracy !== null && accuracy >= 0.8) {
    return { id: 'classic', reason: 'combosGood', accuracy };
  }
  if (drop !== null && drop > -0.05) return { id: 'intervals', reason: 'steady', drop };
  return { id: 'classic', reason: 'balanced' };
}
