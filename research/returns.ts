/**
 * How fast the hand comes back to the guard after each punch, on the labelled clips.
 *   npx tsx research/returns.ts
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadExtracted, replay } from './replay';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const clip of ['clip1', 'clip2', 'clip3']) {
  const file = path.join(root, 'data', 'raw', 'landmarks', `${clip}.full.json`);
  if (!existsSync(file)) continue;
  const { punches } = replay(loadExtracted(file));
  const ms = punches.map((p) => p.returnMs);
  const known = ms.filter((v): v is number => typeof v === 'number').sort((a, b) => a - b);
  const median = known.length > 0 ? known[Math.floor(known.length / 2)] : null;
  console.log(
    `${clip}: ${punches.length} punches; back in ms: ${known.join(' ')}; median ${median ?? '—'}; ` +
      `stayed out ${ms.filter((v) => v === null).length}; not measured ${ms.filter((v) => v === undefined).length}`,
  );
}
