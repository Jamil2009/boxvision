import { createContext, useContext } from 'react';
import { en, type Messages } from './en';
import type { Locale } from './locales';

export interface I18n {
  locale: Locale;
  t: Messages;
  setLocale: (locale: Locale) => void;
}

export const I18nContext = createContext<I18n>({
  locale: 'en',
  t: en,
  setLocale: () => undefined,
});

export const useI18n = (): I18n => useContext(I18nContext);
