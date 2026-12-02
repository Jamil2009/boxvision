/**
 * Accuracy of the punch counter against hand-labelled clips.
 *
 *   npm run eval
 *
 * Labels come from two places:
 *   - research/labels/*.labels.json: files exported from the in-app labeller (punch numbers,
 *     so hand and type are scored too). These win when both exist for a clip.
 *   - research/labels.json: the first, count-only labels (times of sure / unsure punches).
 *
 * Needs landmark files from extract_landmarks.py in data/raw/landmarks/ (not committed: they
 * are derived from footage of real people). Scoring is src/core/evaluation.ts, the same code
 * the app's accuracy card uses.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate } from '../src/core/evaluation';
import { parseLabelFile, type PunchLabel } from '../src/core/labels';
import { loadExtracted, replay } from './replay';

interface LegacyClip {
  athleteCount: number | null;
  sure: number[];
  unsure: number[];
}

interface ClipLabels {
  labels: PunchLabel[];
  athleteCount: number | null;
  source: string;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadClips(): Map<string, ClipLabels> {
  const clips = new Map<string, ClipLabels>();
  const legacy = JSON.parse(
    readFileSync(path.join(root, 'research', 'labels.json'), 'utf8'),
  ) as Record<string, LegacyClip | string>;
  for (const [clip, lab] of Object.entries(legacy)) {
    if (typeof lab === 'string') continue;
    clips.set(clip, {
      labels: [
        ...lab.sure.map((t) => ({ t, number: null, sure: true })),
        ...lab.unsure.map((t) => ({ t, number: null, sure: false })),
      ].sort((a, b) => a.t - b.t),
      athleteCount: lab.athleteCount,
      source: 'labels.json',
    });
  }
  const dir = path.join(root, 'research', 'labels');
  if (existsSync(dir)) {
    for (const name of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const file = parseLabelFile(readFileSync(path.join(dir, name), 'utf8'));
      if (!file) {
        console.warn(`Skipping ${name}: not a BoxVision label file.`);
        continue;
      }
      const clip = file.video.name.replace(/\.[^.]+$/, '');
      clips.set(clip, {
        labels: file.labels,
        athleteCount: clips.get(clip)?.athleteCount ?? null,
        source: `labels/${name}`,
      });
    }
  }
  return clips;
}

const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
const share = (p: { correct: number; total: number }) =>
  p.total > 0 ? `${pct(p.correct / p.total)} (${p.correct}/${p.total})` : '—';

const rows: string[] = [];
for (const [clip, lab] of loadClips()) {
  const sure = lab.labels.filter((l) => l.sure).length;
  for (const model of ['full', 'heavy']) {
    const file = path.join(root, 'data', 'raw', 'landmarks', `${clip}.${model}.json`);
    if (!existsSync(file)) continue;
    const { punches } = replay(loadExtracted(file));
    const s = evaluate(
      punches.map((p) => ({ t: p.t / 1000, role: p.role, kind: p.kind })),
      lab.labels,
    );
    rows.push(
      `${clip.padEnd(6)} ${model.padEnd(6)} found ${String(punches.length).padStart(3)}  ` +
        `labelled ${sure}+${lab.labels.length - sure}?  athlete ${lab.athleteCount ?? '—'}  ` +
        `precision ${pct(s.precision)}  recall ${pct(s.recall)}  F1 ${s.f1.toFixed(2)}  ` +
        `(tp ${s.tp}, fp ${s.fp}, fn ${s.fn})  hand ${share(s.hand)}  type ${share(s.type)}  ` +
        `[${lab.source}]`,
    );
  }
}
console.log(
  rows.length
    ? rows.join('\n')
    : 'No landmark files found; run research/extract_landmarks.py first.',
);
