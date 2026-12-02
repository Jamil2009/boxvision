import { describe, expect, it } from 'vitest';
import { startOfWeek, weekSummary, type HistoryEntry } from './history';
import { summarizeWorkout, type WorkoutRound } from './workout';

const round = (count: number, speed: number, drops = 0, durationMs = 60_000): WorkoutRound => ({
  durationMs,
  punches: Array.from({ length: count }, () => ({ peakSpeed: speed })),
  drops: Array.from({ length: drops }, (_, id) => ({ id })),
});

describe('summarizeWorkout', () => {
  it('lists every round and the drop from first to last', () => {
    const s = summarizeWorkout([round(60, 8, 1), round(54, 7.6), round(45, 7.2, 3)]);
    expect(s.lines.map((l) => l.total)).toEqual([60, 54, 45]);
    expect(s.total).toBe(159);
    expect(s.durationMs).toBe(180_000);
    expect(s.perMinute).toBeCloseTo(53);
    expect(s.paceChange).toBeCloseTo(-0.25);
    expect(s.speedChange).toBeCloseTo(-0.1);
    expect(s.bestRound).toBe(1);
    expect(s.lines[2]?.guardDrops).toBe(3);
  });

  it('leaves a round stopped early out of the comparison and the ranking', () => {
    const s = summarizeWorkout([round(60, 8), round(50, 7), round(20, 9, 0, 12_000)]);
    expect(s.lines.map((l) => l.partial)).toEqual([false, false, true]);
    expect(s.paceChange).toBeCloseTo(-1 / 6);
    expect(s.bestRound).toBe(1);
    expect(s.total).toBe(130);
  });

  it('names no best round on a tie', () => {
    expect(summarizeWorkout([round(30, 5), round(30, 5)]).bestRound).toBeNull();
  });

  it('has no change for a single round or an empty first round', () => {
    expect(summarizeWorkout([round(10, 5)]).paceChange).toBeNull();
    const s = summarizeWorkout([round(0, 0), round(10, 5)]);
    expect(s.paceChange).toBeNull();
    expect(s.bestRound).toBe(2);
  });
});

const entry = (iso: string, total = 50): HistoryEntry => ({
  id: iso,
  startedAt: iso,
  source: 'camera',
  durationMs: 180_000,
  total,
  perMinute: total / 3,
  peakSpeed: 8,
  meanSpeed: 6,
  guardDrops: 0,
  topCombo: null,
  drill: null,
});

describe('weekSummary', () => {
  // Wednesday 2 December 2026, evening (local time).
  const now = new Date(2026, 11, 2, 20, 0);
  const at = (day: number, hour = 18) => new Date(2026, 11, day, hour).toISOString();

  it('starts the week on Monday', () => {
    expect(startOfWeek(now).getDate()).toBe(30); // Monday 30 November
  });

  it('totals this week and compares with last week', () => {
    const s = weekSummary(
      [
        entry(at(2)),
        entry(at(2, 19)),
        entry(at(1)),
        entry(new Date(2026, 10, 25, 18).toISOString(), 100),
      ],
      now,
    );
    expect(s.rounds).toBe(3);
    expect(s.punches).toBe(150);
    expect(s.minutes).toBe(9);
    expect(s.vsLastWeek).toBeCloseTo(0.5);
  });

  it('counts a streak of consecutive training days, today optional', () => {
    expect(
      weekSummary([entry(at(2)), entry(at(1)), entry(new Date(2026, 10, 30).toISOString())], now)
        .streakDays,
    ).toBe(3);
    expect(
      weekSummary([entry(at(1)), entry(new Date(2026, 10, 30).toISOString())], now).streakDays,
    ).toBe(2);
    expect(weekSummary([entry(new Date(2026, 10, 29).toISOString())], now).streakDays).toBe(0);
  });
});
