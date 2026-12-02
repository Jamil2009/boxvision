import { dec } from '../i18n/number';
/** 83_400 ms → "1:23". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Speed with one decimal in the reader's convention (5.4 / 5,4). */
export const formatSpeed = (mps: number | null, locale = 'en'): string =>
  mps === null ? '—' : dec(mps, 1, locale);
