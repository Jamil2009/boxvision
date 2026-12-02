/**
 * Decimal numbers in the reader's convention: "5.4" in English and Chinese, "5,4" in Russian
 * and Azerbaijani. Formatters are cached; creating one per number is slow.
 */
const cache = new Map<string, Intl.NumberFormat>();

export function dec(n: number, digits: number, locale = 'en'): string {
  const key = `${locale}|${digits}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: false,
    });
    cache.set(key, f);
  }
  return f.format(n);
}
