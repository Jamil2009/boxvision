/**
 * Ground-truth punch labels made by a person watching the video, and the file format they are
 * saved in. Labels mark the moment the arm is fully extended, the same instant the detector
 * reports, so the two can be compared directly.
 */
import { roleOfNumber } from './combos';
import type { HandRole, PunchKind } from './types';

export interface PunchLabel {
  /** Seconds from the start of the video. */
  t: number;
  /** Punch number 1–6 (hand and type), or null when only "a punch" is known. */
  number: number | null;
  /** False for ambiguous moments: detections there count neither for nor against. */
  sure: boolean;
}

export interface LabelFile {
  format: 'boxvision.labels';
  version: 1;
  video: { name: string; durationSec: number; sizeBytes: number | null };
  labels: PunchLabel[];
  updatedAt: string;
}

const KIND_OF_NUMBER: Record<number, PunchKind> = {
  1: 'straight',
  2: 'straight',
  3: 'hook',
  4: 'hook',
  5: 'uppercut',
  6: 'uppercut',
};

export const labelRole = (l: PunchLabel): HandRole | null =>
  l.number === null ? null : roleOfNumber(l.number);

export const labelKind = (l: PunchLabel): PunchKind | null =>
  l.number === null ? null : (KIND_OF_NUMBER[l.number] ?? null);

/** Identifies a video across sessions without reading its bytes. */
export const videoKey = (name: string, sizeBytes: number | null, durationSec: number): string =>
  `${name}|${sizeBytes ?? '?'}|${durationSec.toFixed(2)}`;

/** Two marks closer than this are the same punch marked twice; the newer replaces the older, s. */
export const SAME_PUNCH_SEC = 0.08;

export function addLabel(labels: readonly PunchLabel[], label: PunchLabel): PunchLabel[] {
  return [...labels.filter((l) => Math.abs(l.t - label.t) >= SAME_PUNCH_SEC), label].sort(
    (a, b) => a.t - b.t,
  );
}

/** Removes the label nearest to `t`, if one is within `withinSec`. */
export function removeNearest(
  labels: readonly PunchLabel[],
  t: number,
  withinSec = 0.4,
): PunchLabel[] {
  let best = -1;
  for (const [i, l] of labels.entries()) {
    const d = Math.abs(l.t - t);
    if (d <= withinSec && (best < 0 || d < Math.abs((labels[best]?.t ?? Infinity) - t))) best = i;
  }
  return best < 0 ? [...labels] : labels.filter((_, i) => i !== best);
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validates an imported file; returns null for anything that isn't a label file. */
export function parseLabelFile(raw: string): LabelFile | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const video = d.video as Record<string, unknown> | undefined;
  if (d.format !== 'boxvision.labels' || !video || typeof video.name !== 'string') return null;
  if (!isNum(video.durationSec) || !Array.isArray(d.labels)) return null;
  const labels = (d.labels as unknown[])
    .filter((l): l is PunchLabel => {
      if (typeof l !== 'object' || l === null) return false;
      const r = l as Record<string, unknown>;
      const n = r.number;
      return (
        isNum(r.t) &&
        r.t >= 0 &&
        (n === null || (isNum(n) && Number.isInteger(n) && n >= 1 && n <= 6)) &&
        typeof r.sure === 'boolean'
      );
    })
    .sort((a, b) => a.t - b.t);
  return {
    format: 'boxvision.labels',
    version: 1,
    video: {
      name: video.name,
      durationSec: video.durationSec,
      sizeBytes: isNum(video.sizeBytes) ? video.sizeBytes : null,
    },
    labels,
    updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
  };
}

export function serializeLabelFile(file: LabelFile): string {
  return JSON.stringify(file, null, 2);
}
