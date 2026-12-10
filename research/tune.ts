/**
 * Search the punch detector's settings against the hand-labelled clips.
 *
 *   npx tsx research/tune.ts
 *
 * With only two labelled clips the danger is fitting them rather than punching in general, so
 * the search reports three things:
 *   1. the current defaults;
 *   2. leave-one-clip-out: settings chosen on one clip, scored on the other (the honest number
 *      for unseen footage);
 *   3. the best settings for both clips together, kept only if they also hold up in (2).
 * Uses MediaPipe Full landmarks (the model the app runs) and the app's own scoring code.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_ANALYZER_CONFIG, type AnalyzerConfig } from '../src/core/analyzer';
import { evaluate } from '../src/core/evaluation';
import { loadExtracted, replay } from './replay';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const legacy = JSON.parse(
  readFileSync(path.join(root, 'research', 'labels.json'), 'utf8'),
) as Record<string, { sure: number[]; unsure: number[] } | string>;

const clips = Object.entries(legacy)
  .filter((e): e is [string, { sure: number[]; unsure: number[] }] => typeof e[1] !== 'string')
  .map(([name, lab]) => {
    const file = path.join(root, 'data', 'raw', 'landmarks', `${name}.full.json`);
    return existsSync(file)
      ? {
          name,
          data: loadExtracted(file),
          labels: [
            ...lab.sure.map((t) => ({ t, number: null, sure: true })),
            ...lab.unsure.map((t) => ({ t, number: null, sure: false })),
          ].sort((a, b) => a.t - b.t),
        }
      : null;
  })
  .filter((c) => c !== null);

type Params = {
  minGain: number;
  minRiseRate: number;
  minExtension: number;
  retractDrop: number;
  minArmVisibility: number;
  dedupeWindowMs: number;
  smoothingMs: number;
  chestLineRatio: number;
};

function config(p: Params): AnalyzerConfig {
  return {
    ...DEFAULT_ANALYZER_CONFIG,
    minArmVisibility: p.minArmVisibility,
    dedupeWindowMs: p.dedupeWindowMs,
    smoothingMs: p.smoothingMs,
    chestLineRatio: p.chestLineRatio,
    punch: {
      ...DEFAULT_ANALYZER_CONFIG.punch,
      minGain: p.minGain,
      minRiseRate: p.minRiseRate,
      minExtension: p.minExtension,
      retractDrop: p.retractDrop,
    },
  };
}

function score(p: Params) {
  return clips.map((c) => {
    const { punches } = replay(c.data, config(p));
    return evaluate(
      punches.map((x) => ({ t: x.t / 1000, role: x.role, kind: x.kind })),
      c.labels,
    );
  });
}

const d = DEFAULT_ANALYZER_CONFIG;
const defaults: Params = {
  minGain: d.punch.minGain,
  minRiseRate: d.punch.minRiseRate,
  minExtension: d.punch.minExtension,
  retractDrop: d.punch.retractDrop,
  minArmVisibility: d.minArmVisibility,
  dedupeWindowMs: d.dedupeWindowMs,
  smoothingMs: d.smoothingMs,
  chestLineRatio: d.chestLineRatio,
};

const grid: Record<keyof Params, number[]> = {
  minGain: [0.06, 0.08, 0.1, 0.12],
  minRiseRate: [0.5, 0.6, 0.8, 1.0],
  minExtension: [0.65, 0.7, 0.75, 0.8],
  retractDrop: [0.04, 0.05, 0.07],
  minArmVisibility: [0.3],
  dedupeWindowMs: [100, 150, 200],
  smoothingMs: [33, 50, 70],
  chestLineRatio: [0.45, 0.55],
};

const keys = Object.keys(grid) as (keyof Params)[];
const all: { p: Params; f1: number[] }[] = [];
function walk(i: number, p: Partial<Params>) {
  if (i === keys.length) {
    const full = p as Params;
    all.push({ p: full, f1: score(full).map((s) => s.f1) });
    return;
  }
  const k = keys[i];
  for (const v of grid[k]) walk(i + 1, { ...p, [k]: v });
}
walk(0, {});

const fmt = (p: Params) => keys.map((k) => `${k}=${p[k]}`).join(' ');
const base = score(defaults);
console.log(`clips: ${clips.map((c) => c.name).join(', ')}; settings tried: ${all.length}`);
console.log(`defaults      F1 ${base.map((s) => s.f1.toFixed(3)).join(' / ')}`);

// leave one clip out: choose on one, score on the other
for (let held = 0; held < clips.length; held++) {
  const train = all
    .map((r) => ({ ...r, train: r.f1.filter((_, i) => i !== held).reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.train - a.train);
  // the best settings on the clips it may see
  for (const top of train.slice(0, 1)) {
    console.log(
      `chosen without ${clips[held]?.name}: F1 on it ${top.f1[held]?.toFixed(3)} ` +
        `(defaults ${base[held]?.f1.toFixed(3)})   ${fmt(top.p)}`,
    );
  }
}

// best on both, preferring settings that never lose to the defaults on either clip
const ranked = all
  .filter((r) => r.f1.every((f, i) => f >= (base[i]?.f1 ?? 0) - 1e-9))
  .map((r) => ({
    ...r,
    mean: r.f1.reduce((a, b) => a + b, 0) / r.f1.length,
    min: Math.min(...r.f1),
  }))
  .sort((a, b) => b.mean - a.mean || b.min - a.min);
for (const r of ranked.slice(0, 8)) {
  console.log(`both          F1 ${r.f1.map((f) => f.toFixed(3)).join(' / ')}   ${fmt(r.p)}`);
}
