/**
 * Accuracy of the punch counter against hand-labelled clips (research/labels.json).
 *
 *   npm run eval
 *
 * Needs landmark files from extract_landmarks.py in data/raw/landmarks/ (not committed: they
 * are derived from footage of real people).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadExtracted, replay } from './replay';

interface ClipLabels {
  athleteCount: number | null;
  sure: number[];
  unsure: number[];
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const labels = JSON.parse(
  readFileSync(path.join(root, 'research', 'labels.json'), 'utf8'),
) as Record<string, ClipLabels | string>;

/** Greedy one-to-one matching within ±tol s; detections on "unsure" moments are ignored. */
export function score(detected: number[], lab: ClipLabels, tol = 0.18) {
  const sure = [...lab.sure];
  const unsure = [...lab.unsure];
  let tp = 0;
  let fp = 0;
  for (const t of [...detected].sort((a, b) => a - b)) {
    const i = sure.findIndex((s) => Math.abs(s - t) <= tol);
    if (i >= 0) {
      sure.splice(i, 1);
      tp++;
      continue;
    }
    const j = unsure.findIndex((s) => Math.abs(s - t) <= tol);
    if (j >= 0) {
      unsure.splice(j, 1);
      continue;
    }
    fp++;
  }
  const fn = sure.length;
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return { tp, fp, fn, precision, recall, f1 };
}

const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(5);
const rows: string[] = [];
for (const [clip, lab] of Object.entries(labels)) {
  if (typeof lab === 'string') continue;
  for (const model of ['full', 'heavy']) {
    const file = path.join(root, 'data', 'raw', 'landmarks', `${clip}.${model}.json`);
    if (!existsSync(file)) continue;
    const { punches } = replay(loadExtracted(file));
    const s = score(
      punches.map((p) => p.t / 1000),
      lab,
    );
    rows.push(
      `${clip.padEnd(6)} ${model.padEnd(6)} found ${String(punches.length).padStart(3)}  ` +
        `labelled ${lab.sure.length}+${lab.unsure.length}?  athlete ${lab.athleteCount ?? '—'}  ` +
        `precision ${pct(s.precision)}  recall ${pct(s.recall)}  F1 ${s.f1.toFixed(2)}  (tp ${s.tp}, fp ${s.fp}, fn ${s.fn})`,
    );
  }
}
console.log(
  rows.length
    ? rows.join('\n')
    : 'No landmark files found; run research/extract_landmarks.py first.',
);
