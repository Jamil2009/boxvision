// Copies the MediaPipe WASM runtime and downloads the pose models into
// `public/`, so the app is fully self-hosted. Nothing is loaded from a CDN at
// runtime, which matters because Google endpoints are unreachable from
// mainland China, where reviewers of this project may open it.
//
// Usage: npm run assets          (skips files that already exist)
//        npm run assets -- --force

import { copyFile, mkdir, stat, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const force = process.argv.includes('--force');

const WASM_SRC = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const WASM_DST = path.join(root, 'public', 'mediapipe', 'wasm');
const MODEL_DST = path.join(root, 'public', 'models');

const MODELS = ['lite', 'full', 'heavy'].map((variant) => ({
  file: `pose_landmarker_${variant}.task`,
  url: `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${variant}/float16/latest/pose_landmarker_${variant}.task`,
}));

async function exists(file) {
  try {
    return (await stat(file)).size > 0;
  } catch {
    return false;
  }
}

async function copyWasm() {
  await mkdir(WASM_DST, { recursive: true });
  for (const name of await readdir(WASM_SRC)) {
    await copyFile(path.join(WASM_SRC, name), path.join(WASM_DST, name));
  }
  console.log(`wasm   → public/mediapipe/wasm`);
}

async function downloadModels() {
  await mkdir(MODEL_DST, { recursive: true });
  for (const { file, url } of MODELS) {
    const target = path.join(MODEL_DST, file);
    if (!force && (await exists(target))) {
      console.log(`model  ✓ ${file} (cached)`);
      continue;
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to download ${file}: HTTP ${res.status}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    await writeFile(target, bytes);
    console.log(`model  ↓ ${file} (${(bytes.length / 1e6).toFixed(1)} MB)`);
  }
}

await copyWasm();
await downloadModels();
