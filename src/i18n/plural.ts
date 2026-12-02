/**
 * Plural forms per CLDR category. Russian needs one/few/many ("1 удар", "2 удара",
 * "5 ударов"); English and Azerbaijani one/other; Chinese has a single form.
 */
export interface PluralForms {
  one?: string;
  few?: string;
  many?: string;
  other: string;
}

const rulesCache = new Map<string, Intl.PluralRules>();

export function plural(locale: string, n: number, forms: PluralForms): string {
  let rules = rulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    rulesCache.set(locale, rules);
  }
  const category = rules.select(n) as keyof PluralForms;
  return (forms[category] ?? forms.other).replace('#', String(n));
}
