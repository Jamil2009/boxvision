import { describe, expect, it } from 'vitest';
import { MESSAGES, type Locale } from './locales';

/** Collects every leaf of a dictionary as "path → value" (functions are called with samples). */
function leaves(obj: unknown, path = ''): [string, string][] {
  if (typeof obj === 'string') return [[path, obj]];
  if (typeof obj === 'function') {
    const fn = obj as (...a: unknown[]) => unknown;
    // Try plausible arguments (a count, a punch kind, a hand, free text) until one fits.
    const candidates: unknown[][] =
      fn.length === 2
        ? [
            ['lead', 'hook'],
            [3, 4],
            [2, 'Title'],
          ]
        : fn.length === 3
          ? [[3, 4, 1]]
          : [[3], ['hook'], ['lead'], ['x']];
    let sample = '';
    for (const args of candidates) {
      try {
        const out = String(fn(...args));
        if (!out.includes('undefined')) {
          sample = out;
          break;
        }
      } catch {
        // wrong argument type for this function; try the next sample
      }
    }
    return [[path, sample]];
  }
  if (Array.isArray(obj)) return obj.flatMap((v, i) => leaves(v, `${path}[${i}]`));
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  }
  return [];
}

const locales = Object.keys(MESSAGES) as Locale[];

describe('translations', () => {
  const reference = leaves(MESSAGES.en).map(([p]) => p);

  it.each(locales)('%s has every string, none empty', (locale) => {
    const entries = leaves(MESSAGES[locale]);
    expect(entries.map(([p]) => p)).toEqual(reference);
    for (const [path, value] of entries) {
      expect(value.trim(), path).not.toBe('');
      expect(value, path).not.toContain('undefined');
    }
  });

  it.each(locales)('%s keeps emphasis markers balanced', (locale) => {
    for (const [path, value] of leaves(MESSAGES[locale])) {
      expect(value.split('**').length % 2, path).toBe(1);
    }
  });

  it('uses Russian plural forms', () => {
    const count = MESSAGES.ru.punch.count;
    expect(count(1)).toBe('1 удар');
    expect(count(3)).toBe('3 удара');
    expect(count(5)).toBe('5 ударов');
    expect(count(21)).toBe('21 удар');
  });

  it('names six punch numbers for the coach in every language', () => {
    for (const locale of locales) expect(MESSAGES[locale].voice.numbers).toHaveLength(6);
  });
});
