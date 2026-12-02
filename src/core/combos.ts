import type { HandRole, PunchEvent, PunchKind } from './types';

/**
 * Boxing's universal punch numbering, used by coaches in every language:
 * 1 jab, 2 cross, 3 lead hook, 4 rear hook, 5 lead uppercut, 6 rear uppercut.
 */
export const PUNCH_NUMBER: Record<HandRole, Record<PunchKind, number>> = {
  lead: { straight: 1, hook: 3, uppercut: 5 },
  rear: { straight: 2, hook: 4, uppercut: 6 },
};

/** Odd numbers are thrown with the lead hand, even with the rear. */
export const roleOfNumber = (n: number): HandRole => (n % 2 === 1 ? 'lead' : 'rear');

export interface Combo {
  /** Session time of the first punch, ms. */
  t: number;
  numbers: number[];
  /** "1-2-3" */
  code: string;
}

/** Punches whose peaks are at most this far apart belong to one combination, ms. */
export const COMBO_GAP_MS = 700;

/** Groups consecutive punches into combinations of two or more. */
export function findCombos(punches: readonly PunchEvent[], maxGapMs = COMBO_GAP_MS): Combo[] {
  const ordered = [...punches].sort((a, b) => a.t - b.t);
  const combos: Combo[] = [];
  let run: PunchEvent[] = [];
  const close = (): void => {
    const first = run[0];
    if (run.length >= 2 && first) {
      const numbers = run.map((p) => PUNCH_NUMBER[p.role][p.kind]);
      combos.push({ t: first.t, numbers, code: numbers.join('-') });
    }
    run = [];
  };
  for (const p of ordered) {
    const last = run[run.length - 1];
    if (last && p.t - last.t > maxGapMs) close();
    run.push(p);
  }
  close();
  return combos;
}

export interface ComboStats {
  total: number;
  /** Most frequent combinations, most common first (ties: shorter, then earlier). */
  top: { code: string; count: number }[];
  longest: number;
}

export function comboStats(combos: readonly Combo[], limit = 5): ComboStats {
  const counts = new Map<string, { count: number; first: number; length: number }>();
  for (const c of combos) {
    const entry = counts.get(c.code);
    if (entry) entry.count += 1;
    else counts.set(c.code, { count: 1, first: c.t, length: c.numbers.length });
  }
  const top = [...counts.entries()]
    .sort(([, a], [, b]) => b.count - a.count || a.length - b.length || a.first - b.first)
    .slice(0, limit)
    .map(([code, { count }]) => ({ code, count }));
  return {
    total: combos.length,
    top,
    longest: combos.reduce((m, c) => Math.max(m, c.numbers.length), 0),
  };
}
