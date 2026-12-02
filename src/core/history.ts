/**
 * Saved rounds: a compact summary per round, kept on the device. Pure functions here;
 * storage lives in app/historyStore.ts.
 */
import { comboStats, findCombos } from './combos';
import type { DrillSummary } from './drill';
import { summarize } from './summary';
import type { GuardDropEvent, PunchEvent } from './types';

export interface HistoryEntry {
  id: string;
  /** ISO timestamp of the round start. */
  startedAt: string;
  source: 'camera' | 'file';
  durationMs: number;
  total: number;
  perMinute: number;
  peakSpeed: number | null;
  meanSpeed: number | null;
  guardDrops: number;
  topCombo: string | null;
  drill: { called: number; accuracy: number; meanReactionMs: number | null } | null;
}

/** Rounds shorter than this (or with no punches) are tests, not training, and aren't saved. */
export const MIN_SAVED_ROUND_MS = 10_000;
/** About a year of daily three-round sessions; ~350 bytes each, well within storage. */
export const MAX_HISTORY = 1000;

export function buildEntry(input: {
  startedAt: Date;
  source: 'camera' | 'file';
  durationMs: number;
  punches: readonly PunchEvent[];
  drops: readonly GuardDropEvent[];
  drill: DrillSummary | null;
}): HistoryEntry | null {
  if (input.durationMs < MIN_SAVED_ROUND_MS || input.punches.length === 0) return null;
  const s = summarize(input.punches, input.drops, input.durationMs);
  const combos = comboStats(findCombos(input.punches), 1);
  return {
    id: `${input.startedAt.getTime()}-${Math.round(input.durationMs)}`,
    startedAt: input.startedAt.toISOString(),
    source: input.source,
    durationMs: Math.round(input.durationMs),
    total: s.total,
    perMinute: Math.round(s.perMinute * 10) / 10,
    peakSpeed: s.peakSpeed === null ? null : Math.round(s.peakSpeed * 10) / 10,
    meanSpeed: s.meanSpeed === null ? null : Math.round(s.meanSpeed * 10) / 10,
    guardDrops: s.guardDrops,
    topCombo: combos.top[0]?.code ?? null,
    drill:
      input.drill && input.drill.called > 0
        ? {
            called: input.drill.called,
            accuracy: input.drill.accuracy,
            meanReactionMs: input.drill.meanReactionMs,
          }
        : null,
  };
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

const inRange = (v: unknown, lo: number, hi: number): v is number => num(v) && v >= lo && v <= hi;
const optRange = (v: unknown, lo: number, hi: number): v is number | null =>
  v === null || inRange(v, lo, hi);

/**
 * Rebuilds one stored or imported round field by field: unknown fields are dropped, and values
 * outside what a person can do are rejected, because history feeds the pace targets (a forged
 * 9000 punches per minute must not move them).
 */
function cleanEntry(e: unknown): HistoryEntry | null {
  if (typeof e !== 'object' || e === null) return null;
  const r = e as Record<string, unknown>;
  const d = r.drill as Record<string, unknown> | null | undefined;
  if (
    typeof r.id !== 'string' ||
    r.id.length > 100 ||
    typeof r.startedAt !== 'string' ||
    Number.isNaN(Date.parse(r.startedAt)) ||
    (r.source !== 'camera' && r.source !== 'file') ||
    !inRange(r.durationMs, 0, 4 * 3600_000) ||
    !inRange(r.total, 0, 20_000) ||
    !inRange(r.perMinute, 0, 400) ||
    !optRange(r.peakSpeed, 0, 30) ||
    !optRange(r.meanSpeed, 0, 30) ||
    !inRange(r.guardDrops, 0, 20_000) ||
    !(
      r.topCombo === null ||
      (typeof r.topCombo === 'string' && /^[1-6](-[1-6]){0,9}$/.test(r.topCombo))
    )
  ) {
    return null;
  }
  let drill: HistoryEntry['drill'] = null;
  if (d !== null && d !== undefined) {
    if (
      typeof d !== 'object' ||
      !inRange(d.called, 0, 20_000) ||
      !inRange(d.accuracy, 0, 1) ||
      !optRange(d.meanReactionMs, 0, 10_000)
    ) {
      return null;
    }
    drill = { called: d.called, accuracy: d.accuracy, meanReactionMs: d.meanReactionMs };
  }
  return {
    id: r.id,
    startedAt: r.startedAt,
    source: r.source,
    durationMs: r.durationMs,
    total: r.total,
    perMinute: r.perMinute,
    peakSpeed: r.peakSpeed,
    meanSpeed: r.meanSpeed,
    guardDrops: r.guardDrops,
    topCombo: r.topCombo,
    drill,
  };
}

/** Parses stored or imported history, dropping anything malformed or implausible. */
export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.flatMap((e) => {
    const clean = cleanEntry(e);
    return clean ? [clean] : [];
  });
}

/** Adds an entry (replacing one with the same id), newest first, capped. */
export function addEntry(entries: readonly HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...entries.filter((e) => e.id !== entry.id)]
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, MAX_HISTORY);
}

export interface Bests {
  rounds: number;
  totalPunches: number;
  bestPace: HistoryEntry | null;
  fastest: HistoryEntry | null;
}

/**
 * A pace record needs a real round: ten seconds of flurry (or a short clip) says nothing
 * about the pace a boxer can hold, ms.
 */
export const MIN_RECORD_ROUND_MS = 60_000;

export function personalBests(entries: readonly HistoryEntry[]): Bests {
  let bestPace: HistoryEntry | null = null;
  let fastest: HistoryEntry | null = null;
  for (const e of entries) {
    const counts = e.durationMs >= MIN_RECORD_ROUND_MS;
    if (counts && (!bestPace || e.perMinute > bestPace.perMinute)) bestPace = e;
    if (e.peakSpeed !== null && (!fastest || e.peakSpeed > (fastest.peakSpeed ?? 0))) fastest = e;
  }
  return {
    rounds: entries.length,
    totalPunches: entries.reduce((sum, e) => sum + e.total, 0),
    bestPace,
    fastest,
  };
}

/** Monday 00:00 local time of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

const dayKey = (d: Date): string => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export interface WeekSummary {
  rounds: number;
  punches: number;
  minutes: number;
  /** Punches this week relative to the whole of last week, or null without last week. */
  vsLastWeek: number | null;
  /** Consecutive days with at least one round, ending today (or yesterday: today isn't over). */
  streakDays: number;
}

export function weekSummary(entries: readonly HistoryEntry[], now: Date): WeekSummary {
  const weekStart = startOfWeek(now).getTime();
  // Calendar arithmetic, not 7 × 24 h: a week with a clock change is 167 or 169 hours long.
  const lastWeek = new Date(weekStart);
  lastWeek.setDate(lastWeek.getDate() - 7);
  const lastWeekStart = lastWeek.getTime();
  let rounds = 0;
  let punches = 0;
  let ms = 0;
  let lastWeekPunches = 0;
  const days = new Set<string>();
  for (const e of entries) {
    const at = new Date(e.startedAt);
    days.add(dayKey(at));
    const t = at.getTime();
    if (t >= weekStart && t <= now.getTime()) {
      rounds++;
      punches += e.total;
      ms += e.durationMs;
    } else if (t >= lastWeekStart && t < weekStart) {
      lastWeekPunches += e.total;
    }
  }
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let streakDays = 0;
  while (days.has(dayKey(day))) {
    streakDays++;
    day.setDate(day.getDate() - 1);
  }
  return {
    rounds,
    punches,
    minutes: Math.round(ms / 60_000),
    vsLastWeek: lastWeekPunches > 0 ? (punches - lastWeekPunches) / lastWeekPunches : null,
    streakDays,
  };
}
