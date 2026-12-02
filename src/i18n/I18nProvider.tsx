import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nContext } from './context';
import { detectLocale, MESSAGES, saveLocale, type Locale } from './locales';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectLocale);

  useEffect(() => {
    // Screen readers, hyphenation and CJK font selection all key off <html lang>.
    document.documentElement.lang = MESSAGES[locale].meta.lang;
    document.title = MESSAGES[locale].meta.title;
  }, [locale]);

  const value = useMemo(
    () => ({
      locale,
      t: MESSAGES[locale],
      setLocale: (next: Locale) => {
        saveLocale(next);
        setLocaleState(next);
      },
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Renders `**emphasis**` from translated copy as <strong>, without HTML injection. */
export function Rich({ text }: { text: string }) {
  const parts = text.split('**');
  return <>{parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}</>;
}
