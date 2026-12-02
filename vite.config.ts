import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Content-Security-Policy for the built app (static hosts like GitHub Pages can't send
 * headers, so it goes in a meta tag). Only this origin may serve code; WebAssembly needs
 * 'wasm-unsafe-eval' for MediaPipe; styles allow inline for React's style attributes; video
 * comes from blob: URLs of picked files. Not applied in development, where Vite injects
 * inline scripts for hot reload.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentSecurityPolicy = (): Plugin => ({
  name: 'boxvision-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<meta charset="UTF-8" />',
      `<meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
    ),
});

export default defineConfig({
  // Relative base so the build works from any sub-path (GitHub Pages, Gitee Pages). It needs
  // http(s): module scripts, WebAssembly and the camera don't run from file://.
  base: './',
  plugins: [react(), contentSecurityPolicy()],
  // Names the service worker's app cache, so every release replaces the previous one.
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  // MediaPipe ships its own WASM loader; pre-bundling it breaks the loader's relative paths.
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
