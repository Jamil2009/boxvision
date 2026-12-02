/**
 * Moving training data between devices without a server: everything goes into one file the
 * athlete carries over (messenger, cable, USB stick), and importing merges it with what the
 * device already has. Nothing is ever overwritten or lost, and importing the same file twice
 * changes nothing.
 *
 * No cloud on purpose: the app promises that data stays on the device, and it has to work in
 * mainland China, where many foreign services are unreachable.
 */
import { addEntry, MAX_HISTORY, parseHistory, type HistoryEntry } from './history';
import { parseLabelFile, type LabelFile } from './labels';

export interface BackupFile {
  format: 'boxvision.backup';
  version: 1;
  createdAt: string;
  history: HistoryEntry[];
  /** Label files by video key (see labels.ts). */
  labels: Record<string, LabelFile>;
}

export function makeBackup(
  history: readonly HistoryEntry[],
  labels: Readonly<Record<string, LabelFile>>,
  now: Date,
): BackupFile {
  return {
    format: 'boxvision.backup',
    version: 1,
    createdAt: now.toISOString(),
    history: [...history],
    labels: { ...labels },
  };
}

/** Validates an imported file; malformed entries are dropped, a foreign file gives null. */
export function parseBackup(raw: string): BackupFile | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.format !== 'boxvision.backup' || !Array.isArray(d.history)) return null;
  const labels: Record<string, LabelFile> = {};
  if (typeof d.labels === 'object' && d.labels !== null) {
    for (const [key, value] of Object.entries(d.labels as Record<string, unknown>)) {
      const file = parseLabelFile(JSON.stringify(value));
      if (file) labels[key] = file;
    }
  }
  return {
    format: 'boxvision.backup',
    version: 1,
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : '',
    history: parseHistory(JSON.stringify(d.history)),
    labels,
  };
}

export interface MergeResult {
  history: HistoryEntry[];
  labels: Record<string, LabelFile>;
  /** Rounds this device didn't have. */
  roundsAdded: number;
  /** Videos whose labels were new here, or newer in the file. */
  videosUpdated: number;
}

/**
 * Union of both sides. Rounds are matched by id (start time + duration), so the same round
 * is never counted twice; for labels of the same video the more recently edited file wins.
 */
export function mergeBackup(
  history: readonly HistoryEntry[],
  labels: Readonly<Record<string, LabelFile>>,
  incoming: BackupFile,
): MergeResult {
  const mine = new Set(history.map((e) => e.id));
  let merged = [...history];
  for (const e of incoming.history) if (!mine.has(e.id)) merged = addEntry(merged, e);
  merged = merged.slice(0, MAX_HISTORY);
  // The list is capped: a round from the file that fell off the end wasn't really added.
  const roundsAdded = merged.filter((e) => !mine.has(e.id)).length;

  const outLabels: Record<string, LabelFile> = { ...labels };
  let videosUpdated = 0;
  for (const [key, file] of Object.entries(incoming.labels)) {
    const current = outLabels[key];
    if (!current || Date.parse(file.updatedAt) > Date.parse(current.updatedAt)) {
      outLabels[key] = file;
      videosUpdated++;
    }
  }
  return { history: merged, labels: outLabels, roundsAdded, videosUpdated };
}
