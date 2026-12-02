/**
 * A workout is what a boxer actually does: several timed rounds with rest between them.
 * This module summarises one, round by round, so the drop in output from the first round to
 * the last (the conditioning a coach watches) is visible.
 */
import type { GuardDropEvent, PunchEvent } from './types';

export const ROUND_COUNTS = [1, 3, 4, 6, 12] as const;
export const REST_LENGTHS = [30, 60, 90] as const;
/** The clapper sounds this long before a round or a rest ends, as in a boxing gym, s. */
export const WARNING_SEC = 10;

export interface WorkoutRound {
  durationMs: number;
  punches: readonly Pick<PunchEvent, 'peakSpeed'>[];
  drops: readonly Pick<GuardDropEvent, 'id'>[];
}

export interface RoundLine {
  /** 1-based round number. */
  round: number;
  durationMs: number;
  total: number;
  perMinute: number;
  peakSpeed: number | null;
  meanSpeed: number | null;
  guardDrops: number;
  /** Stopped well short of the full round: shown, but not compared or ranked. */
  partial: boolean;
}

/** A round shorter than this share of the longest one was cut short. */
export const FULL_ROUND_SHARE = 0.8;

export interface WorkoutSummary {
  lines: RoundLine[];
  total: number;
  durationMs: number;
  perMinute: number;
  /** Pace of the last full round relative to the first (−0.2 = 20 % slower), or null. */
  paceChange: number | null;
  /** Mean punch speed of the last round relative to the first, or null. */
  speedChange: number | null;
  /** The full round with the highest pace; null on a tie. */
  bestRound: number | null;
}

const perMinute = (n: number, ms: number): number => (ms > 0 ? n / (ms / 60_000) : 0);

const change = (from: number | null, to: number | null): number | null =>
  from !== null && to !== null && from > 0 ? (to - from) / from : null;

export function summarizeWorkout(rounds: readonly WorkoutRound[]): WorkoutSummary {
  const longest = Math.max(0, ...rounds.map((r) => r.durationMs));
  const lines = rounds.map((r, i): RoundLine => {
    const speeds = r.punches.map((p) => p.peakSpeed);
    return {
      round: i + 1,
      durationMs: r.durationMs,
      total: r.punches.length,
      perMinute: perMinute(r.punches.length, r.durationMs),
      peakSpeed: speeds.length > 0 ? Math.max(...speeds) : null,
      meanSpeed: speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : null,
      guardDrops: r.drops.length,
      partial: r.durationMs < FULL_ROUND_SHARE * longest,
    };
  });
  const full = lines.filter((l) => !l.partial);
  const total = lines.reduce((s, l) => s + l.total, 0);
  const durationMs = lines.reduce((s, l) => s + l.durationMs, 0);
  const first = full[0];
  const last = full.length > 1 ? full[full.length - 1] : undefined;
  let bestRound: number | null = null;
  for (const l of full) {
    const best = bestRound === null ? undefined : lines[bestRound - 1];
    if (l.total > 0 && (!best || l.perMinute > best.perMinute)) bestRound = l.round;
  }
  // A tie isn't a best round.
  const bestPace = bestRound === null ? null : Math.round(lines[bestRound - 1]?.perMinute ?? 0);
  if (full.filter((l) => Math.round(l.perMinute) === bestPace).length > 1) bestRound = null;
  return {
    lines,
    total,
    durationMs,
    perMinute: perMinute(total, durationMs),
    paceChange: first && last ? change(first.perMinute, last.perMinute) : null,
    speedChange: first && last ? change(first.meanSpeed, last.meanSpeed) : null,
    bestRound,
  };
}
