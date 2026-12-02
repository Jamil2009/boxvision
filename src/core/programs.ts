/**
 * Workout programs: what a coach writes on the whiteboard. Each round has a focus, and pace
 * rounds get a number to hit that comes from the athlete's own history, not a generic table,
 * so the same program is hard for a beginner and for a pro.
 *
 * Pure data and functions; the app runs them (src/ui/App.tsx).
 */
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
  | { kind: 'hold'; share: number };

export interface RoundPlan {
  lengthSec: number;
  focus: RoundFocus;
}

export interface Program {
  id: ProgramId;
  restSec: number;
  rounds: readonly RoundPlan[];
}

export const PROGRAM_IDS = ['custom', 'fundamentals', 'classic', 'endurance', 'intervals'] as const;
export type ProgramId = (typeof PROGRAM_IDS)[number];

const free: RoundFocus = { kind: 'free' };
const repeat = (n: number, plan: RoundPlan): RoundPlan[] => Array.from({ length: n }, () => plan);

export const PROGRAMS: Record<Exclude<ProgramId, 'custom'>, Program> = {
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
