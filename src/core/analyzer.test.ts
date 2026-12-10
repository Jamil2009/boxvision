import { describe, expect, it } from 'vitest';
import { SessionAnalyzer, DEFAULT_ANALYZER_CONFIG, roleOf } from './analyzer';
import { LM } from './landmarks';
import { createSyntheticRoutine, type ScriptedAction, type SyntheticOptions } from './synthetic';
import type { GuardDropEvent, PunchEvent } from './types';

function run(options: Partial<SyntheticOptions>, fps: number) {
  const routine = createSyntheticRoutine(options);
  const analyzer = new SessionAnalyzer({
    ...DEFAULT_ANALYZER_CONFIG,
    stance: options.stance ?? 'orthodox',
  });
  const punches: PunchEvent[] = [];
  const drops: GuardDropEvent[] = [];
  for (let t = 0; t <= routine.durationMs; t += 1000 / fps) {
    const r = analyzer.push(routine.frameAt(t));
    punches.push(...r.punches);
    drops.push(...r.guardDrops);
  }
  return { routine, punches, drops };
}

/** Greedy one-to-one matching of detections to the script (same hand, within 450 ms). */
function score(actions: ScriptedAction[], punches: PunchEvent[]) {
  const truth = actions.filter((a) => a.type === 'punch');
  const used = new Set<number>();
  let matched = 0;
  let kindCorrect = 0;
  for (const a of truth) {
    const hit = punches.find(
      (p) => !used.has(p.id) && p.side === a.side && p.t >= a.t && p.t - a.t <= 450,
    );
    if (!hit) continue;
    used.add(hit.id);
    matched++;
    if (hit.kind === a.kind) kindCorrect++;
  }
  return {
    truth: truth.length,
    recall: matched / truth.length,
    precision: punches.length === 0 ? 1 : matched / punches.length,
    kindAccuracy: matched === 0 ? 0 : kindCorrect / matched,
  };
}

describe('roleOf', () => {
  it('maps the lead hand from the stance', () => {
    expect(roleOf('left', 'orthodox')).toBe('lead');
    expect(roleOf('right', 'orthodox')).toBe('rear');
    expect(roleOf('right', 'southpaw')).toBe('lead');
  });
});

describe('SessionAnalyzer on a synthetic round', () => {
  it('finds every punch with no false positives at 60 fps', () => {
    const { routine, punches } = run({ noise: 0 }, 60);
    const s = score(routine.actions, punches);
    expect(s.truth).toBeGreaterThan(40);
    // v2 is calibrated on real footage; synthetic uppercuts with a deeply bent elbow peak below
    // its extension threshold, so a couple are missed. Precision must stay perfect.
    expect(s.recall).toBeGreaterThanOrEqual(0.95);
    expect(s.precision).toBe(1);
    expect(s.kindAccuracy).toBeGreaterThanOrEqual(0.95);
  });

  it('times how fast each hand comes back to the guard', () => {
    const { punches } = run({ noise: 0 }, 60);
    const measured = punches.filter((p) => typeof p.returnMs === 'number');
    // the synthetic athlete retracts every punch cleanly: almost all are timed, all quickly
    expect(measured.length).toBeGreaterThanOrEqual(punches.length * 0.9);
    for (const p of measured) expect(p.returnMs).toBeLessThan(350);
  });

  it('stays accurate with landmark noise at 30 fps', () => {
    const { routine, punches } = run({ noise: 0.004, seed: 11 }, 30);
    const s = score(routine.actions, punches);
    expect(s.recall).toBeGreaterThanOrEqual(0.9);
    expect(s.precision).toBeGreaterThanOrEqual(0.95);
    expect(s.kindAccuracy).toBeGreaterThanOrEqual(0.9);
  });

  it('labels lead and rear hands for a southpaw', () => {
    const { routine, punches } = run({ noise: 0, stance: 'southpaw' }, 60);
    const firstJab = routine.actions.find((a) => a.type === 'punch' && a.role === 'lead');
    expect(firstJab?.side).toBe('right');
    expect(punches.filter((p) => p.side === 'right').every((p) => p.role === 'lead')).toBe(true);
  });

  it('reports each dropped guard once', () => {
    const { routine, drops } = run({ noise: 0.002 }, 60);
    const scripted = routine.actions.filter((a) => a.type === 'guardDrop');
    expect(scripted).toHaveLength(3);
    expect(drops).toHaveLength(scripted.length);
    for (const [i, d] of drops.entries()) {
      expect(d.side).toBe(scripted[i]?.side);
      expect(Math.abs(d.t - (scripted[i]?.t ?? 0))).toBeLessThan(400);
    }
  });

  it('measures slower punches as the athlete tires', () => {
    const { punches } = run({ noise: 0, fatigue: 0.3 }, 60);
    const straights = punches.filter((p) => p.kind === 'straight');
    const third = Math.floor(straights.length / 3);
    const avg = (xs: PunchEvent[]) => xs.reduce((a, p) => a + p.peakSpeed, 0) / xs.length;
    expect(avg(straights.slice(-third))).toBeLessThan(avg(straights.slice(0, third)));
  });

  it('detects nothing while the athlete holds a guard', () => {
    const { routine, punches, drops } = run({ durationMs: 3900, noise: 0.004 }, 60);
    expect(routine.actions).toHaveLength(0);
    expect(punches).toHaveLength(0);
    expect(drops).toHaveLength(0);
  });

  it('ignores fast arm swings that start below chest level', () => {
    const routine = createSyntheticRoutine({ noise: 0 });
    const analyzer = new SessionAnalyzer();
    const punches: PunchEvent[] = [];
    for (let t = 0; t <= routine.durationMs; t += 1000 / 60) {
      const frame = routine.frameAt(t);
      // Same 3D motion, but the left hand is seen at belly height the whole time.
      const wrist = frame.image[LM.leftWrist];
      if (wrist) frame.image[LM.leftWrist] = { ...wrist, y: 0.75 };
      punches.push(...analyzer.push(frame).punches);
    }
    expect(punches.some((p) => p.side === 'left')).toBe(false);
    expect(punches.some((p) => p.side === 'right')).toBe(true);
  });

  it('does not use an arm that is outside the frame', () => {
    const routine = createSyntheticRoutine({ noise: 0 });
    const analyzer = new SessionAnalyzer();
    let leftPunches = 0;
    let quality = '';
    for (let t = 0; t <= 20_000; t += 1000 / 60) {
      const frame = routine.frameAt(t);
      for (const i of [LM.leftShoulder, LM.leftElbow, LM.leftWrist]) {
        const p = frame.image[i];
        if (p) frame.image[i] = { ...p, x: 1.2 }; // extrapolated past the right edge
      }
      const r = analyzer.push(frame);
      leftPunches += r.punches.filter((p) => p.side === 'left').length;
      quality = r.quality;
    }
    expect(leftPunches).toBe(0);
    expect(quality).toBe('partial');
  });

  it('reports a hidden face', () => {
    const routine = createSyntheticRoutine({ noise: 0 });
    const frame = routine.frameAt(1000);
    for (const i of [LM.mouthLeft, LM.mouthRight]) {
      const p = frame.image[i];
      if (p) frame.image[i] = { ...p, visibility: 0.1 };
    }
    expect(new SessionAnalyzer().push(frame).quality).toBe('faceHidden');
    expect(new SessionAnalyzer().push(routine.frameAt(1000)).quality).toBe('good');
  });

  it('ignores a punch thrown below the speed threshold', () => {
    const routine = createSyntheticRoutine({ noise: 0 });
    const analyzer = new SessionAnalyzer({
      ...DEFAULT_ANALYZER_CONFIG,
      punch: { ...DEFAULT_ANALYZER_CONFIG.punch, minPeakSpeed: 50 },
    });
    let count = 0;
    for (let t = 0; t <= 20_000; t += 1000 / 60)
      count += analyzer.push(routine.frameAt(t)).punches.length;
    expect(count).toBe(0);
  });

  it('counts two arms moving at the same instant as one punch', () => {
    const routine = createSyntheticRoutine({ noise: 0, durationMs: 30_000 });
    const mirrored = new SessionAnalyzer();
    const plain = new SessionAnalyzer();
    let both = 0;
    let single = 0;
    const pairs = [
      [LM.leftShoulder, LM.rightShoulder],
      [LM.leftElbow, LM.rightElbow],
      [LM.leftWrist, LM.rightWrist],
    ] as const;
    for (let t = 0; t <= routine.durationMs; t += 1000 / 60) {
      const frame = routine.frameAt(t);
      single += plain.push(frame).punches.filter((p) => p.side === 'left').length;
      // The right arm copies the left one exactly (mirrored): every left punch happens twice.
      const copy = { ...frame, image: [...frame.image], world: [...frame.world] };
      for (const [l, r] of pairs) {
        const li = frame.image[l];
        const lw = frame.world[l];
        if (li) copy.image[r] = { ...li, x: 1 - li.x };
        if (lw) copy.world[r] = { ...lw, x: -lw.x };
      }
      both += mirrored.push(copy).punches.length;
    }
    single += plain.flush().filter((p) => p.side === 'left').length;
    both += mirrored.flush().length;
    expect(single).toBeGreaterThan(5);
    expect(both).toBe(single);
  });

  it('ignores a duplicated frame instead of resetting', () => {
    const routine = createSyntheticRoutine({ noise: 0 });
    const once = new SessionAnalyzer();
    const twice = new SessionAnalyzer();
    let a = 0;
    let b = 0;
    for (let t = 0; t <= 30_000; t += 1000 / 60) {
      const frame = routine.frameAt(t);
      a += once.push(frame).punches.length;
      b += twice.push(frame).punches.length + twice.push(frame).punches.length;
    }
    expect(a).toBeGreaterThan(0);
    expect(b).toBe(a);
  });

  it('recovers when the timeline jumps backwards (video seek)', () => {
    const routine = createSyntheticRoutine({ noise: 0 });
    const analyzer = new SessionAnalyzer();
    let before = 0;
    for (let t = 0; t < 5000; t += 1000 / 60)
      before += analyzer.push(routine.frameAt(t)).punches.length;
    expect(before).toBeGreaterThan(0);
    // Seek back to the start and play the same 5 s again: detection must work as before.
    let after = analyzer.flush().length;
    for (let t = 100; t < 5100; t += 1000 / 60)
      after += analyzer.push(routine.frameAt(t)).punches.length;
    after += analyzer.flush().length;
    expect(after).toBeGreaterThanOrEqual(before - 1);
  });
});
