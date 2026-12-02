import { describe, expect, it } from 'vitest';
import { comboStats, findCombos } from './combos';
import { DrillScheduler, scoreCallout, summarizeDrill, type Callout } from './drill';
import type { HandRole, PunchEvent, PunchKind } from './types';

let id = 0;
const punch = (
  t: number,
  role: HandRole,
  kind: PunchKind = 'straight',
  durationMs = 150,
): PunchEvent => ({
  id: ++id,
  t,
  side: role === 'lead' ? 'left' : 'right',
  role,
  kind,
  peakSpeed: 4,
  durationMs,
  elbowAngle: 160,
});

describe('findCombos', () => {
  it('groups punches thrown close together and names them by number', () => {
    const combos = findCombos([
      punch(1000, 'lead'),
      punch(1300, 'rear'),
      punch(1650, 'lead', 'hook'),
      punch(4000, 'lead'), // alone: not a combination
      punch(7000, 'lead', 'uppercut'),
      punch(7400, 'rear'),
    ]);
    expect(combos.map((c) => c.code)).toEqual(['1-2-3', '5-2']);
    expect(combos[0]?.t).toBe(1000);
  });

  it('splits a run where the pause is too long', () => {
    expect(
      findCombos([
        punch(0, 'lead'),
        punch(500, 'rear'),
        punch(1300, 'lead'),
        punch(1700, 'rear'),
      ]).map((c) => c.code),
    ).toEqual(['1-2', '1-2']);
  });

  it('ignores input order', () => {
    expect(findCombos([punch(300, 'rear'), punch(0, 'lead')]).map((c) => c.code)).toEqual(['1-2']);
  });
});

describe('comboStats', () => {
  it('ranks combinations by frequency and reports the longest', () => {
    const s = comboStats(
      findCombos([
        punch(0, 'lead'),
        punch(300, 'rear'),
        punch(3000, 'lead'),
        punch(3300, 'rear'),
        punch(6000, 'lead'),
        punch(6300, 'rear'),
        punch(6600, 'lead', 'hook'),
        punch(6900, 'rear'),
      ]),
    );
    expect(s.total).toBe(3);
    expect(s.top[0]).toEqual({ code: '1-2', count: 2 });
    expect(s.longest).toBe(4);
  });

  it('handles no combinations', () => {
    expect(comboStats([])).toEqual({ total: 0, top: [], longest: 0 });
  });
});

describe('coach drill', () => {
  const call: Callout = { id: 1, t: 10_000, combo: [1, 2] };

  it('scores the right hands in order as a hit, with reaction time', () => {
    const r = scoreCallout(call, [punch(10_550, 'lead'), punch(10_850, 'rear')]);
    expect(r.status).toBe('hit');
    expect(r.reactionMs).toBe(400); // 10 550 − 150 ms rise − 10 000
    expect(r.thrown).toBe('LR');
  });

  it('scores the wrong order as partial', () => {
    expect(scoreCallout(call, [punch(10_550, 'rear'), punch(10_850, 'lead')]).status).toBe(
      'partial',
    );
  });

  it('scores too few punches as partial and none as a miss', () => {
    expect(scoreCallout(call, [punch(10_550, 'lead')]).status).toBe('partial');
    const miss = scoreCallout(call, []);
    expect(miss.status).toBe('miss');
    expect(miss.reactionMs).toBeNull();
  });

  it('does not credit punches thrown before the call or after the window', () => {
    const r = scoreCallout(call, [punch(10_100, 'lead'), punch(20_000, 'rear')]);
    expect(r.status).toBe('miss');
  });

  it('summarises accuracy and reaction', () => {
    const s = summarizeDrill([
      scoreCallout(call, [punch(10_550, 'lead'), punch(10_850, 'rear')]),
      scoreCallout({ ...call, id: 2, t: 20_000 }, [punch(20_450, 'lead'), punch(20_700, 'rear')]),
      scoreCallout({ ...call, id: 3, t: 30_000 }, []),
    ]);
    expect(s.called).toBe(3);
    expect(s.hits).toBe(2);
    expect(s.accuracy).toBeCloseTo(2 / 3);
    expect(s.meanReactionMs).toBeCloseTo(350);
    expect(s.bestReactionMs).toBe(300);
  });

  it('schedules calls with pauses, deterministically for a seed', () => {
    const times = (seed: number) => {
      const s = new DrillScheduler('basic', 3000, seed);
      const out: number[] = [];
      for (let t = 0; t < 60_000; t += 100) {
        const c = s.poll(t);
        if (c) out.push(c.t);
      }
      return out;
    };
    const a = times(42);
    expect(a[0]).toBe(3000);
    expect(a).toEqual(times(42));
    for (let i = 1; i < a.length; i++)
      expect((a[i] ?? 0) - (a[i - 1] ?? 0)).toBeGreaterThanOrEqual(3300);
  });
});
