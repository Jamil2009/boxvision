import { describe, expect, it } from 'vitest';
import { isMaleVoice, rankVoices } from './voices';

const v = (name: string, lang: string) => ({ name, lang, localService: true });

describe('coach voice choice', () => {
  it('recognises male voices by name, not substrings', () => {
    expect(isMaleVoice('Microsoft Dmitry Online (Natural) - Russian (Russia)')).toBe(true);
    expect(isMaleVoice('Microsoft Babek Online (Natural) - Azerbaijani')).toBe(true);
    expect(isMaleVoice('Microsoft Yunxi Online (Natural) - Chinese (Mainland)')).toBe(true);
    expect(isMaleVoice('Google UK English Male')).toBe(true);
    expect(isMaleVoice('Microsoft Svetlana Online (Natural) - Russian (Russia)')).toBe(false);
    expect(isMaleVoice('Google UK English Female')).toBe(false);
    expect(isMaleVoice('Markus')).toBe(false); // "mark" inside another name
  });

  it('puts a natural male voice in the right language first', () => {
    const ranked = rankVoices(
      [
        v('Microsoft Irina - Russian (Russia)', 'ru-RU'),
        v('Microsoft Pavel - Russian (Russia)', 'ru-RU'),
        v('Microsoft Dmitry Online (Natural) - Russian (Russia)', 'ru-RU'),
        v('Microsoft Svetlana Online (Natural) - Russian (Russia)', 'ru-RU'),
        v('Microsoft David - English (United States)', 'en-US'),
      ],
      'ru-RU',
    );
    expect(ranked.map((x) => x.name)).toEqual([
      'Microsoft Dmitry Online (Natural) - Russian (Russia)',
      'Microsoft Pavel - Russian (Russia)',
      'Microsoft Svetlana Online (Natural) - Russian (Russia)',
      'Microsoft Irina - Russian (Russia)',
    ]);
  });

  it('returns nothing when the device has no voice for the language', () => {
    expect(rankVoices([v('Microsoft David', 'en-US')], 'az-AZ')).toEqual([]);
  });
});
