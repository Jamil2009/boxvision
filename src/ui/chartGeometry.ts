/** Round axis maximum and step, e.g. max 13 with 4 ticks → step 5, max 15. */
export function niceScale(max: number, targetTicks = 4): { max: number; step: number } {
  if (!(max > 0)) return { max: 1, step: 1 };
  const raw = max / targetTicks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return { max: Math.ceil(max / step) * step, step };
}

const TIME_STEPS_SEC = [1, 2, 5, 10, 15, 30, 60, 120, 300] as const;

/** Clock-friendly tick step for a time axis: 0:05, 0:10… never 0:02.5. */
export function timeStepSec(spanSec: number, maxTicks = 6): number {
  return TIME_STEPS_SEC.find((s) => spanSec / s <= maxTicks) ?? 600;
}

/** Tick values from 0 to `max` inclusive, free of float drift (0.30000000000000004). */
export const ticks = (max: number, step: number): number[] =>
  Array.from({ length: Math.round(max / step) + 1 }, (_, i) => Number((i * step).toFixed(6)));

/** SVG path for a column whose top (data) end is rounded and baseline end is square. */
export function topRoundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, h, w / 2));
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}
