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
import { parseLabelFile, videoKey, type LabelFile } from './labels';

/** Larger files are refused before parsing: a real backup is a few hundred kilobytes. */
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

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
  const labels: Record<string, LabelFile> = Object.create(null) as Record<string, LabelFile>;
  if (typeof d.labels === 'object' && d.labels !== null) {
    for (const value of Object.values(d.labels as Record<string, unknown>)) {
      const file = parseLabelFile(JSON.stringify(value));
      // The key is recomputed from the file's own video: a file can't overwrite the labels
      // of some other video by naming its key.
      if (file) {
        const { name, sizeBytes, durationSec } = file.video;
        labels[videoKey(name, sizeBytes, durationSec)] = file;
      }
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
  /** New rounds left out because history is full (the device's own rounds are never dropped). */
  roundsSkipped: number;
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
  const seen = new Set(history.map((e) => e.id));
  const fresh: HistoryEntry[] = [];
  for (const e of incoming.history) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    fresh.push(e);
  }
  // History has a cap. The device's own rounds always stay; new rounds fill the free room,
  // newest first, and the rest are reported as skipped rather than silently pushing out
  // what the athlete already had.
  fresh.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const room = Math.max(0, MAX_HISTORY - history.length);
  const added = fresh.slice(0, room);
  let merged = [...history];
  for (const e of added) merged = addEntry(merged, e);
  const roundsAdded = added.length;
  const roundsSkipped = fresh.length - added.length;

  const outLabels: Record<string, LabelFile> = { ...labels };
  let videosUpdated = 0;
  const now = Date.now();
  // An edit time in the future would win every later merge; count it as "now".
  const editedAt = (f: LabelFile): number => Math.min(Date.parse(f.updatedAt) || 0, now);
  for (const [key, file] of Object.entries(incoming.labels)) {
    const current = outLabels[key];
    if (!current || editedAt(file) > editedAt(current)) {
      outLabels[key] = file;
      videosUpdated++;
    }
  }
  return { history: merged, labels: outLabels, roundsAdded, roundsSkipped, videosUpdated };
}
