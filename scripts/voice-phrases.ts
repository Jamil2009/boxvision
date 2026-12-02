/**
 * Lists every phrase the coach can say, per language, for scripts/make_voice.py to
 * synthesize once with a neural voice. The ids are the contract with src/app/voiceClips.ts.
 *
 *   npm run voice   (writes scripts/voice/phrases.json, then public/voice/)
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DRILL_COMBOS } from '../src/core/drill';
import { ROUND_COUNTS } from '../src/core/workout';
import { MESSAGES, type Locale } from '../src/i18n/locales';
import { clipIds } from '../src/app/voiceClipIds';

/** Male neural voices, chosen by ear for a coach: calm but energetic. */
const VOICES: Record<Locale, string> = {
  ru: 'ru-RU-DmitryNeural',
  az: 'az-AZ-BabekNeural',
  en: 'en-US-AndrewNeural',
  zh: 'zh-CN-YunjianNeural',
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const maxRound = Math.max(...ROUND_COUNTS);
const combos = [...DRILL_COMBOS.basic, ...DRILL_COMBOS.advanced];

const out = Object.fromEntries(
  (Object.keys(MESSAGES) as Locale[]).map((locale) => {
    const v = MESSAGES[locale].voice;
    const word = (n: number) => v.numbers[n - 1] ?? String(n);
    const items: { id: string; text: string; fast?: boolean }[] = [
      ...v.numbers.map((text, i) => ({ id: clipIds.number(i + 1), text })),
      // A whole combination in one breath sounds like a coach; numbers glued together don't.
      ...combos.map((c) => ({ id: clipIds.combo(c), text: c.map(word).join(', '), fast: true })),
      ...v.handsUp.map((text, i) => ({ id: clipIds.handsUp(i), text, fast: true })),
      ...Array.from({ length: maxRound }, (_, i) => ({
        id: clipIds.round(i + 1),
        text: v.round(i + 1),
      })),
      { id: clipIds.lastRound, text: v.lastRound },
      { id: clipIds.rest, text: v.rest },
      { id: clipIds.tenSeconds, text: v.tenSeconds },
      { id: clipIds.done, text: v.done },
      { id: clipIds.test, text: v.test },
    ];
    return [locale, { voice: VOICES[locale], items }];
  }),
);

writeFileSync(path.join(root, 'scripts', 'voice', 'phrases.json'), JSON.stringify(out, null, 2));
console.log(
  Object.entries(out)
    .map(([l, o]) => `${l}: ${o.items.length} phrases (${o.voice})`)
    .join('\n'),
);
