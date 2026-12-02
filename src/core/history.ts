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
export const MAX_HISTORY = 200;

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
const numOrNull = (v: unknown): v is number | null => v === null || num(v);

/** Parses stored history, silently dropping anything malformed (old versions, manual edits). */
export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.filter((e): e is HistoryEntry => {
    if (typeof e !== 'object' || e === null) return false;
    const r = e as Record<string, unknown>;
    const drill = r.drill as Record<string, unknown> | null | undefined;
    return (
      typeof r.id === 'string' &&
      typeof r.startedAt === 'string' &&
      !Number.isNaN(Date.parse(r.startedAt)) &&
      (r.source === 'camera' || r.source === 'file') &&
      num(r.durationMs) &&
      num(r.total) &&
      num(r.perMinute) &&
      numOrNull(r.peakSpeed) &&
      numOrNull(r.meanSpeed) &&
      num(r.guardDrops) &&
      (r.topCombo === null || typeof r.topCombo === 'string') &&
      (drill === null ||
        (typeof drill === 'object' &&
          num(drill.called) &&
          num(drill.accuracy) &&
          numOrNull(drill.meanReactionMs)))
    );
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

export function personalBests(entries: readonly HistoryEntry[]): Bests {
  let bestPace: HistoryEntry | null = null;
  let fastest: HistoryEntry | null = null;
  for (const e of entries) {
    if (!bestPace || e.perMinute > bestPace.perMinute) bestPace = e;
    if (e.peakSpeed !== null && (!fastest || e.peakSpeed > (fastest.peakSpeed ?? 0))) fastest = e;
  }
  return {
    rounds: entries.length,
    totalPunches: entries.reduce((sum, e) => sum + e.total, 0),
    bestPace,
    fastest,
  };
}
