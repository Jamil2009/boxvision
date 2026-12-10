/**
 * The coach's notes after a round: what to fix, what to try, what went well, each tied to the
 * round's own numbers and with a drill. Rules a boxing coach would apply, not a language
 * model: it runs offline on the phone, sends nothing anywhere, and can only say what the data
 * shows. The UI words each note (src/i18n); this file decides which notes apply.
 */
import { findCombos } from './combos';
import type { DrillSummary } from './drill';
import type { HistoryEntry } from './history';
import type { GuardDropEvent, HandRole, PunchEvent, PunchKind } from './types';

export type NoteTone = 'fix' | 'tip' | 'good';

export type CoachNote =
  | { id: 'guardDrops'; tone: 'fix'; count: number; hand: HandRole }
  | { id: 'guardSolid'; tone: 'good'; minutes: number }
  | { id: 'handsOut'; tone: 'fix'; share: number; medianMs: number }
  | { id: 'leadOnly'; tone: 'tip'; share: number }
  | { id: 'rearHeavy'; tone: 'tip'; share: number }
  | { id: 'straightsOnly'; tone: 'tip'; share: number }
  | { id: 'singles'; tone: 'tip'; share: number }
  | { id: 'combosGood'; tone: 'good'; longest: number; code: string }
  | { id: 'paceFade'; tone: 'fix'; drop: number }
  | { id: 'speedFade'; tone: 'fix'; drop: number }
  | { id: 'idleGap'; tone: 'tip'; seconds: number; atMs: number }
  | { id: 'paceUp'; tone: 'good'; change: number }
  | { id: 'paceDown'; tone: 'tip'; change: number }
  | { id: 'drillLow'; tone: 'fix'; accuracy: number }
  | { id: 'reactionSlow'; tone: 'tip'; ms: number }
  | { id: 'drillGood'; tone: 'good'; accuracy: number }
  | { id: 'speedRecord'; tone: 'good'; speed: number }
  | { id: 'workoutFade'; tone: 'fix'; drop: number }
  | { id: 'tooShort'; tone: 'tip' };

export interface RoundInput {
  durationMs: number;
  punches: readonly PunchEvent[];
  drops: readonly GuardDropEvent[];
  drill: DrillSummary | null;
  /** Earlier rounds from the same source, newest first (not including this one). */
  history: readonly HistoryEntry[];
  /** Pace change from the workout's first full round to its last, when a workout ended. */
  workoutPaceChange: number | null;
}

/** A hand not back at the guard this long after the punch "hung out", ms. */
export const SLOW_RETURN_MS = 350;
/** Too few measured returns say nothing. */
export const MIN_RETURNS = 10;

/** Below this a round says too little for advice (a quick test, a short clip). */
export const MIN_ADVICE_MS = 30_000;
export const MIN_ADVICE_PUNCHES = 10;
/** At most this many notes: a coach gives a few clear points, not a list. */
export const MAX_NOTES = 4;

const share = (part: number, whole: number): number => (whole > 0 ? part / whole : 0);

/** Pace (punches per minute) between two times of the round, ms. */
function paceBetween(punches: readonly PunchEvent[], from: number, to: number): number {
  const n = punches.filter((p) => p.t >= from && p.t < to).length;
  return to > from ? n / ((to - from) / 60_000) : 0;
}

function meanSpeed(punches: readonly PunchEvent[]): number | null {
  return punches.length > 0 ? punches.reduce((s, p) => s + p.peakSpeed, 0) / punches.length : null;
}

/** Every note that applies, before choosing the few to show. */
export function findNotes(r: RoundInput): CoachNote[] {
  const notes: CoachNote[] = [];
  const total = r.punches.length;
  const minutes = r.durationMs / 60_000;
  if (r.durationMs < MIN_ADVICE_MS || total < MIN_ADVICE_PUNCHES) {
    return [{ id: 'tooShort', tone: 'tip' }];
  }

  // Guard: the most common mistake, and the one that gets you hit.
  const dropsPerMin = r.drops.length / minutes;
  if (r.drops.length >= 3 && dropsPerMin >= 1) {
    const lead = r.drops.filter((d) => d.role === 'lead').length;
    notes.push({
      id: 'guardDrops',
      tone: 'fix',
      count: r.drops.length,
      hand: lead >= r.drops.length - lead ? 'lead' : 'rear',
    });
  } else if (r.drops.length === 0 && r.durationMs >= 60_000) {
    notes.push({ id: 'guardSolid', tone: 'good', minutes: Math.round(minutes) });
  }

  // Hands back after the punch: a hand left out is how a counter lands. Measured on real
  // footage: about 0.12–0.15 s is typical, so 0.35 s is clearly slow.
  const returns = r.punches.filter((p) => p.returnMs !== undefined);
  if (returns.length >= MIN_RETURNS) {
    const slow = returns.filter((p) => p.returnMs === null || (p.returnMs ?? 0) > SLOW_RETURN_MS);
    const known = returns
      .map((p) => p.returnMs)
      .filter((v): v is number => typeof v === 'number')
      .sort((a, b) => a - b);
    const medianMs = known[Math.floor(known.length / 2)] ?? SLOW_RETURN_MS;
    if (slow.length / returns.length >= 0.25) {
      notes.push({ id: 'handsOut', tone: 'fix', share: slow.length / returns.length, medianMs });
    }
  }

  // Pace and speed through the round: the first third against the last.
  if (r.durationMs >= 90_000) {
    const third = r.durationMs / 3;
    const early = paceBetween(r.punches, 0, third);
    const late = paceBetween(r.punches, 2 * third, r.durationMs);
    if (early > 0 && late / early - 1 <= -0.25) {
      notes.push({ id: 'paceFade', tone: 'fix', drop: 1 - late / early });
    }
    const s0 = meanSpeed(r.punches.filter((p) => p.t < third));
    const s1 = meanSpeed(r.punches.filter((p) => p.t >= 2 * third));
    if (s0 !== null && s1 !== null && s0 > 0 && s1 / s0 - 1 <= -0.15) {
      notes.push({ id: 'speedFade', tone: 'fix', drop: 1 - s1 / s0 });
    }
  }
  if (r.workoutPaceChange !== null && r.workoutPaceChange <= -0.15) {
    notes.push({ id: 'workoutFade', tone: 'fix', drop: -r.workoutPaceChange });
  }

  // The coach's combinations.
  if (r.drill && r.drill.called >= 5) {
    if (r.drill.accuracy < 0.6) {
      notes.push({ id: 'drillLow', tone: 'fix', accuracy: r.drill.accuracy });
    } else if (r.drill.meanReactionMs !== null && r.drill.meanReactionMs > 900) {
      notes.push({ id: 'reactionSlow', tone: 'tip', ms: r.drill.meanReactionMs });
    } else if (r.drill.accuracy >= 0.85) {
      notes.push({ id: 'drillGood', tone: 'good', accuracy: r.drill.accuracy });
    }
  }

  // Hands: a jab-only round, or no jab to set things up.
  const leadShare = share(r.punches.filter((p) => p.role === 'lead').length, total);
  if (total >= 20 && leadShare > 0.8) notes.push({ id: 'leadOnly', tone: 'tip', share: leadShare });
  else if (total >= 20 && leadShare < 0.35) {
    notes.push({ id: 'rearHeavy', tone: 'tip', share: 1 - leadShare });
  }

  // Punch types: straights only.
  const kinds = new Map<PunchKind, number>();
  for (const p of r.punches) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
  const straightShare = share(kinds.get('straight') ?? 0, total);
  if (total >= 20 && straightShare > 0.85) {
    notes.push({ id: 'straightsOnly', tone: 'tip', share: straightShare });
  }

  // Combinations: single shots, or good long ones.
  const combos = findCombos(r.punches);
  const inCombos = combos.reduce((n, c) => n + c.numbers.length, 0);
  const longest = combos.reduce<(typeof combos)[number] | null>(
    (best, c) => (!best || c.numbers.length > best.numbers.length ? c : best),
    null,
  );
  if (share(inCombos, total) < 0.3) {
    notes.push({ id: 'singles', tone: 'tip', share: 1 - share(inCombos, total) });
  } else if (longest && longest.numbers.length >= 4) {
    notes.push({
      id: 'combosGood',
      tone: 'good',
      longest: longest.numbers.length,
      code: longest.code,
    });
  }

  // Standing still: the longest stretch without a punch.
  const times = [0, ...[...r.punches].map((p) => p.t).sort((a, b) => a - b), r.durationMs];
  let gap = 0;
  let gapAt = 0;
  for (let i = 1; i < times.length; i++) {
    const g = (times[i] ?? 0) - (times[i - 1] ?? 0);
    if (g > gap) {
      gap = g;
      gapAt = times[i - 1] ?? 0;
    }
  }
  if (r.durationMs >= 60_000 && gap >= 10_000) {
    notes.push({ id: 'idleGap', tone: 'tip', seconds: Math.round(gap / 1000), atMs: gapAt });
  }

  // Against the athlete's own past.
  const pace = total / minutes;
  const prev = r.history.find((e) => e.durationMs >= MIN_ADVICE_MS);
  if (prev && prev.perMinute > 0) {
    const change = pace / prev.perMinute - 1;
    if (change >= 0.1) notes.push({ id: 'paceUp', tone: 'good', change });
    else if (change <= -0.15) notes.push({ id: 'paceDown', tone: 'tip', change });
  }
  const peak = Math.max(...r.punches.map((p) => p.peakSpeed));
  const bestBefore = Math.max(0, ...r.history.map((e) => e.peakSpeed ?? 0));
  if (r.history.length >= 3 && peak > bestBefore) {
    notes.push({ id: 'speedRecord', tone: 'good', speed: peak });
  }
  return notes;
}

/**
 * The notes to show: the two most important fixes, one tip, and one thing that went well,
 * because a coach who only criticises gets tuned out. Order: fixes first.
 */
export function coachNotes(r: RoundInput): CoachNote[] {
  const all = findNotes(r);
  const fixes = all.filter((n) => n.tone === 'fix').slice(0, 2);
  const tips = all.filter((n) => n.tone === 'tip').slice(0, fixes.length >= 2 ? 1 : 2);
  const good = all.filter((n) => n.tone === 'good').slice(0, 1);
  return [...fixes, ...tips, ...good].slice(0, MAX_NOTES);
}
