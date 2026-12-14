/**
 * Coach drill: the app calls a combination ("one-two-three"), the athlete throws it, and the
 * answer is scored on the hands used, in order, and on reaction time.
 *
 * Only the hand sequence is checked, not the punch type: hand (lead/rear) is what the pose
 * model gets right almost always, while hook-vs-straight is still rule-based. Calling "1-2"
 * and answering lead-rear counts as a hit.
 */
import { roleOfNumber } from './combos';
import type { PunchEvent } from './types';

export type DrillLevel = 'basic' | 'advanced';

export const DRILL_COMBOS: Record<DrillLevel, readonly (readonly number[])[]> = {
  basic: [[1], [2], [1, 2], [1, 1], [1, 1, 2], [2, 1], [1, 2, 1]],
  advanced: [
    [1, 2, 3],
    [1, 2, 3, 2],
    [3, 2],
    [1, 6, 3],
    [5, 2],
    [2, 3, 2],
    [1, 1, 2, 3],
    [1, 2, 5, 2],
  ],
};

export interface Callout {
  id: number;
  /** Session time the combination was called, ms. */
  t: number;
  combo: readonly number[];
}

export type CalloutStatus = 'hit' | 'partial' | 'miss';

export interface CalloutResult {
  callout: Callout;
  status: CalloutStatus;
  /** From the call to the start of the first punch, ms; null when nothing was thrown. */
  reactionMs: number | null;
  /** Hands actually used, in order, within the answer window. */
  thrown: string;
}

/** Faster than this after the call is anticipation, not a reaction, ms. */
export const MIN_REACTION_MS = 120;

/** Time allowed to answer: a base plus a little per punch, ms. */
export const answerWindowMs = (combo: readonly number[]): number => 1800 + 450 * combo.length;

export function scoreCallout(callout: Callout, punches: readonly PunchEvent[]): CalloutResult {
  const end = callout.t + answerWindowMs(callout.combo);
  const answer = punches
    .filter((p) => {
      const start = p.t - p.durationMs;
      return start >= callout.t + MIN_REACTION_MS && p.t <= end;
    })
    .sort((a, b) => a.t - b.t)
    .slice(0, callout.combo.length);

  const first = answer[0];
  const reactionMs = first ? first.t - first.durationMs - callout.t : null;
  const expected = callout.combo.map(roleOfNumber);
  const matches =
    answer.length === expected.length && answer.every((p, i) => p.role === expected[i]);
  const status: CalloutStatus = matches ? 'hit' : answer.length > 0 ? 'partial' : 'miss';
  return {
    callout,
    status,
    reactionMs,
    thrown: answer.map((p) => (p.role === 'lead' ? 'L' : 'R')).join(''),
  };
}

export interface DrillSummary {
  called: number;
  hits: number;
  accuracy: number;
  meanReactionMs: number | null;
  bestReactionMs: number | null;
}

export function summarizeDrill(results: readonly CalloutResult[]): DrillSummary {
  const hits = results.filter((r) => r.status === 'hit');
  const reactions = hits.map((r) => r.reactionMs).filter((x): x is number => x !== null);
  return {
    called: results.length,
    hits: hits.length,
    accuracy: results.length > 0 ? hits.length / results.length : 0,
    meanReactionMs:
      reactions.length > 0 ? reactions.reduce((a, b) => a + b, 0) / reactions.length : null,
    bestReactionMs: reactions.length > 0 ? Math.min(...reactions) : null,
  };
}

/**
 * Decides when to call the next combination. Deterministic for a given seed so a drill can be
 * replayed in tests; pauses 1.5–3 s after each answer window so the athlete can reset.
 */
export class DrillScheduler {
  private nextAt: number;
  private nextId = 1;
  private state: number;

  constructor(
    private readonly level: DrillLevel,
    startAt: number,
    seed = Date.now(),
    /** A lesson's own combinations, called instead of the level's. */
    private readonly combos: readonly (readonly number[])[] | null = null,
  ) {
    this.nextAt = startAt;
    this.state = seed >>> 0 || 1;
  }

  /** Returns a callout if one is due at time `t`, otherwise null. */
  poll(t: number): Callout | null {
    if (t < this.nextAt) return null;
    const pool = this.combos && this.combos.length > 0 ? this.combos : DRILL_COMBOS[this.level];
    const combo = pool[Math.floor(this.random() * pool.length)] ?? [1];
    const callout: Callout = { id: this.nextId++, t, combo };
    this.nextAt = t + answerWindowMs(combo) + 1500 + this.random() * 1500;
    return callout;
  }

  /** xorshift32: small, seedable, good enough for picking drills. */
  private random(): number {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    return this.state / 4294967296;
  }
}
