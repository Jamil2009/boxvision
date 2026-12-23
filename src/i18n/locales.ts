import { az } from './az';
import { en, type Messages } from './en';
import { ru } from './ru';
import { zh } from './zh';

export type Locale = 'en' | 'ru' | 'az' | 'zh';

/** Display order in the language picker. */
export const LOCALE_ORDER: readonly Locale[] = ['az', 'ru', 'en', 'zh'];

export const MESSAGES: Record<Locale, Messages> = { en, ru, az, zh };

const STORAGE_KEY = 'boxvision.locale';

const isLocale = (v: unknown): v is Locale => v === 'en' || v === 'ru' || v === 'az' || v === 'zh';

/**
 * What a link from the static pages asked for (scripts/pages.ts): /?lang=ru&open=course. Read
 * once at start-up and removed from the address, so a reload keeps the visitor's later choices.
 */
export const LINK: { lang: Locale | null; open: string | null } = (() => {
  if (typeof window === 'undefined') return { lang: null, open: null };
  const url = new URL(window.location.href);
  const lang = url.searchParams.get('lang');
  const open = url.searchParams.get('open');
  if (lang !== null || open !== null) {
    url.searchParams.delete('lang');
    url.searchParams.delete('open');
    window.history.replaceState(null, '', url);
  }
  if (isLocale(lang)) saveLocale(lang);
  return { lang: isLocale(lang) ? lang : null, open };
})();

/** Saved choice first, then the browser's preferred languages, then English. */
export function detectLocale(): Locale {
  if (LINK.lang) return LINK.lang;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    // Storage unavailable: fall through to the browser languages.
  }
  const preferred = typeof navigator === 'undefined' ? [] : navigator.languages;
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }
  return 'en';
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
}
