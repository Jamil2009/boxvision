import {
  parseLabelFile,
  serializeLabelFile,
  videoKey,
  type LabelFile,
  type PunchLabel,
} from '../core/labels';
import type { VideoIdentity } from './controller';

/** Label files saved on this device, one per video. */
const STORAGE_KEY = 'boxvision.labels.v1';

/** Every saved label file, by video key. */
export function readAll(): Record<string, LabelFile> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as unknown;
    if (typeof data !== 'object' || data === null) return {};
    const out: Record<string, LabelFile> = {};
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      const file = parseLabelFile(JSON.stringify(value));
      if (file) out[key] = file;
    }
    return out;
  } catch {
    return {};
  }
}

/** Returns false when storage refused the write (quota full, private mode). */
export function writeAll(all: Record<string, LabelFile>): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    return true;
  } catch {
    // Quota or private mode: labels last for this visit; export keeps them safe.
    return false;
  }
}

const keyOf = (v: VideoIdentity): string => videoKey(v.name, v.sizeBytes, v.durationSec);

/**
 * Finds the labels for a video: by exact identity first, then by name and duration, so a
 * clip loaded by URL (no size known) still finds labels made from the picked file.
 */
export function findLabels(video: VideoIdentity): LabelFile | null {
  const all = readAll();
  const exact = all[keyOf(video)];
  if (exact) return exact;
  // Same name and length; when both sizes are known they must match too (two different
  // "video.mp4" clips of similar length are not the same video). Newest labels first.
  const candidates = Object.values(all).filter(
    (f) =>
      f.video.name === video.name &&
      Math.abs(f.video.durationSec - video.durationSec) < 0.05 &&
      (f.video.sizeBytes === null ||
        video.sizeBytes === null ||
        f.video.sizeBytes === video.sizeBytes),
  );
  candidates.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return candidates[0] ?? null;
}

export function saveLabels(video: VideoIdentity, labels: readonly PunchLabel[]): LabelFile {
  const file: LabelFile = {
    format: 'boxvision.labels',
    version: 1,
    video: { ...video },
    labels: [...labels],
    updatedAt: new Date().toISOString(),
  };
  const key = keyOf(video);
  const others = Object.entries(readAll()).filter(([k]) => k !== key);
  writeAll(Object.fromEntries(labels.length > 0 ? [...others, [key, file]] : others));
  return file;
}

export const exportLabels = (file: LabelFile): string => serializeLabelFile(file);
