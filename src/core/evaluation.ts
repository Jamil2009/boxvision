/**
 * Scores detected punches against human labels: counting (precision, recall, F1), and, for
 * matched punches whose label says which punch it was, hand and type accuracy with a
 * confusion matrix. Used by the in-app accuracy card and by research/evaluate.ts.
 */
import { labelKind, labelRole, type PunchLabel } from './labels';
import type { HandRole, PunchKind } from './types';

export interface Detection {
  /** Seconds from the start of the video. */
  t: number;
  role: HandRole;
  kind: PunchKind;
}

export const KINDS_ORDER: readonly PunchKind[] = ['straight', 'hook', 'uppercut'];

export interface Evaluation {
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
  hand: { correct: number; total: number };
  type: { correct: number; total: number; matrix: Record<PunchKind, Record<PunchKind, number>> };
  /** Sure labels nothing was detected for. */
  missed: PunchLabel[];
  /** Detections no label explains. */
  extra: Detection[];
}

/** Default matching window: a detection within ±0.18 s of a label is the same punch. */
export const MATCH_TOLERANCE_SEC = 0.18;

const emptyMatrix = (): Record<PunchKind, Record<PunchKind, number>> => ({
  straight: { straight: 0, hook: 0, uppercut: 0 },
  hook: { straight: 0, hook: 0, uppercut: 0 },
  uppercut: { straight: 0, hook: 0, uppercut: 0 },
});

/**
 * One-to-one matching in time order: each detection takes the earliest free sure label within
 * the tolerance, else an unsure one (counted neither way), else it is a false positive.
 * Earliest-first (not nearest-first) gives the largest possible number of matches for points
 * on a line: nearest-first can steal a label a later detection needed.
 */
export function evaluate(
  detections: readonly Detection[],
  labels: readonly PunchLabel[],
  tol = MATCH_TOLERANCE_SEC,
): Evaluation {
  const byTime = [...labels].sort((a, b) => a.t - b.t);
  const sure = byTime.filter((l) => l.sure).map((l) => ({ l, used: false }));
  const unsure = byTime.filter((l) => !l.sure).map((l) => ({ l, used: false }));
  // Labels arrive sorted by time, so the first free one in range is the earliest.
  const nearest = (pool: { l: PunchLabel; used: boolean }[], t: number) =>
    pool.find((c) => !c.used && Math.abs(c.l.t - t) <= tol) ?? null;

  let tp = 0;
  const extra: Detection[] = [];
  const hand = { correct: 0, total: 0 };
  const type = { correct: 0, total: 0, matrix: emptyMatrix() };

  for (const d of [...detections].sort((a, b) => a.t - b.t)) {
    const match = nearest(sure, d.t);
    if (match) {
      match.used = true;
      tp++;
      const role = labelRole(match.l);
      const kind = labelKind(match.l);
      if (role) {
        hand.total++;
        if (role === d.role) hand.correct++;
      }
      if (kind) {
        type.total++;
        type.matrix[kind][d.kind]++;
        if (kind === d.kind) type.correct++;
      }
      continue;
    }
    const maybe = nearest(unsure, d.t);
    if (maybe) {
      maybe.used = true;
      continue;
    }
    extra.push(d);
  }

  const missed = sure.filter((c) => !c.used).map((c) => c.l);
  const fp = extra.length;
  const fn = missed.length;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return { tp, fp, fn, precision, recall, f1, hand, type, missed, extra };
}
