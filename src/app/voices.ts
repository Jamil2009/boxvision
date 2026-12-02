/**
 * Picks the coach's voice from what the device offers. The Web Speech API has no "gender"
 * field, so male voices are recognised by name, and neural voices ("Natural", "Neural",
 * "Premium", "Enhanced") are preferred because they sound far more human than the classic
 * concatenative ones. Edge's online voices (e.g. "Microsoft Dmitry Online (Natural)") and
 * Apple's premium voices are the best available in a browser.
 */
export interface VoiceInfo {
  name: string;
  lang: string;
  localService: boolean;
}

/** Known male voice names across Windows, Edge, macOS/iOS, Android and Chrome. */
const MALE_NAMES = [
  // English
  'guy',
  'davis',
  'andrew',
  'brian',
  'christopher',
  'eric',
  'roger',
  'steffan',
  'ryan',
  'thomas',
  'william',
  'daniel',
  'alex',
  'fred',
  'aaron',
  'arthur',
  'david',
  'mark',
  'george',
  'james',
  'tom',
  'oliver',
  'male',
  // Russian
  'dmitry',
  'pavel',
  'yuri',
  'maxim',
  'artem',
  // Azerbaijani
  'babek',
  // Chinese
  'yunxi',
  'yunjian',
  'yunyang',
  'yunze',
  'yunfeng',
  'yunhao',
  'kangkang',
  'li-mu',
  'limu',
];

const FEMALE_HINTS = [
  'female',
  'zira',
  'svetlana',
  'irina',
  'milena',
  'banu',
  'xiaoxiao',
  'huihui',
  'yaoyao',
  'tingting',
  'samantha',
  'aria',
  'jenny',
];

const NATURAL_HINTS = ['natural', 'neural', 'premium', 'enhanced', 'online', 'siri'];

const lower = (s: string): string => s.toLowerCase();

export const isMaleVoice = (name: string): boolean => {
  const n = lower(name);
  if (FEMALE_HINTS.some((h) => n.includes(h))) return false;
  return MALE_NAMES.some((m) => new RegExp(`(^|[^a-z])${m}([^a-z]|$)`).test(n));
};

export const isNaturalVoice = (name: string): boolean =>
  NATURAL_HINTS.some((h) => lower(name).includes(h));

/** Voices for a language, best coach voice first: male, then natural-sounding, then exact region. */
export function rankVoices<T extends VoiceInfo>(voices: readonly T[], lang: string): T[] {
  const want = lower(lang);
  const base = want.split('-')[0] ?? want;
  const score = (v: T): number => {
    const vl = lower(v.lang).replace('_', '-');
    return (
      (vl === want ? 4 : 0) + (isMaleVoice(v.name) ? 30 : 0) + (isNaturalVoice(v.name) ? 20 : 0)
    );
  };
  return voices
    .filter((v) => lower(v.lang).replace('_', '-').split('-')[0] === base)
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}
