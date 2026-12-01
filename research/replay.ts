/**
 * Replays landmarks extracted by extract_landmarks.py through the exact analyser the web app
 * uses, so a video can be analysed frame by frame and deterministically.
 *
 *   npx tsx research/replay.ts data/raw/landmarks/clip3.full.json [--json]
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import {
  DEFAULT_ANALYZER_CONFIG,
  SessionAnalyzer,
  type AnalyzerConfig,
} from '../src/core/analyzer';
import type { GuardDropEvent, PoseFrame, PunchEvent } from '../src/core/types';

export interface Extracted {
  video: string;
  model: string;
  fps: number;
  width?: number;
  height?: number;
  frames: { t: number; image: PoseFrame['image'] | null; world: PoseFrame['world'] | null }[];
}

export function loadExtracted(file: string): Extracted {
  return JSON.parse(readFileSync(file, 'utf8')) as Extracted;
}

export function replay(data: Extracted, config: AnalyzerConfig = DEFAULT_ANALYZER_CONFIG) {
  const analyzer = new SessionAnalyzer(config);
  const aspect = data.width && data.height ? data.width / data.height : 16 / 9;
  const punches: PunchEvent[] = [];
  const drops: GuardDropEvent[] = [];
  for (const f of data.frames) {
    if (!f.image || !f.world) continue;
    const r = analyzer.push({ t: f.t, image: f.image, world: f.world, aspect });
    punches.push(...r.punches);
    drops.push(...r.guardDrops);
  }
  punches.push(...analyzer.flush());
  return { punches, drops };
}

if (process.argv[1]?.endsWith('replay.ts')) {
  const [file, ...rest] = process.argv.slice(2);
  if (!file) throw new Error('usage: replay.ts <landmarks.json> [--json]');
  const { punches, drops } = replay(loadExtracted(file));
  if (rest.includes('--json')) {
    console.log(JSON.stringify({ punches, drops }));
  } else {
    const by = (s: string) => punches.filter((p) => p.side === s).length;
    console.log(
      `${basename(file)}: ${punches.length} punches (left ${by('left')}, right ${by('right')}), ${drops.length} guard drops`,
    );
    for (const p of punches) {
      console.log(
        `  ${(p.t / 1000).toFixed(2).padStart(6)}s  ${p.side.padEnd(5)}  ${p.kind.padEnd(8)}  ${p.peakSpeed.toFixed(1)} m/s`,
      );
    }
  }
}
