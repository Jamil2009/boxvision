import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DRILL_COMBOS } from '../src/core/drill';
import { ROUND_COUNTS } from '../src/core/workout';
import { MESSAGES, type Locale } from '../src/i18n/locales';
import { clipIds } from '../src/app/voiceClipIds';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(
  readFileSync(path.join(root, 'public', 'voice', 'manifest.json'), 'utf8'),
) as {
  locales: Record<string, { voice: string; complete?: boolean; ids: string[] } | undefined>;
};

/** Every clip the app can ask for (see audioCues.ts). */
const needed = (locale: Locale): string[] => [
  ...MESSAGES[locale].voice.numbers.map((_, i) => clipIds.number(i + 1)),
  ...[...DRILL_COMBOS.basic, ...DRILL_COMBOS.advanced].map((c) => clipIds.combo(c)),
  ...MESSAGES[locale].voice.handsUp.map((_, i) => clipIds.handsUp(i)),
  ...Array.from({ length: Math.max(...ROUND_COUNTS) }, (_, i) => clipIds.round(i + 1)),
  clipIds.lastRound,
  clipIds.rest,
  clipIds.tenSeconds,
  clipIds.done,
  clipIds.test,
];

describe('recorded coach voice', () => {
  it.each(Object.keys(MESSAGES) as Locale[])(
    '%s: every listed clip is a real recording',
    (locale) => {
      const entry = manifest.locales[locale];
      expect(entry, locale).toBeDefined();
      for (const id of entry?.ids ?? []) {
        const file = path.join(root, 'public', 'voice', locale, `${id}.mp3`);
        expect(existsSync(file), `${locale}/${id}.mp3`).toBe(true);
        // An empty file is a failed synthesis, not a clip.
        expect(statSync(file).size, `${locale}/${id}.mp3 size`).toBeGreaterThan(1024);
      }
    },
  );

  it.each(Object.keys(MESSAGES) as Locale[])(
    '%s: marked complete only when every phrase the app can ask for exists',
    (locale) => {
      const entry = manifest.locales[locale];
      const missing = needed(locale).filter((id) => !(entry?.ids ?? []).includes(id));
      expect(entry?.complete, `${locale} missing: ${missing.join(', ')}`).toBe(
        missing.length === 0,
      );
    },
  );

  it('has the full recorded voice for at least three of the four languages', () => {
    const complete = Object.values(manifest.locales).filter((e) => e?.complete).length;
    expect(complete).toBeGreaterThanOrEqual(3);
  });
});
