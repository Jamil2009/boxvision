import { describe, expect, it } from 'vitest';
import {
  classifyPunch,
  DEFAULT_PUNCH_CONFIG,
  PunchDetector,
  type ArmSample,
} from './punchDetector';

const sample = (t: number, extension: number, speed: number, elbowAngle = 90): ArmSample => ({
  t,
  extension,
  speed,
  elbowAngle,
  velocity: { x: 0, y: 0, z: -speed },
});

/** Feeds an extension profile sampled at 60 fps; speed is derived from the profile. */
function feed(
  detector: PunchDetector,
  profile: (t: number) => number,
  ms: number,
  armLength = 0.6,
  elbow = 170,
) {
  const out = [];
  let prev = profile(0);
  for (let t = 0; t <= ms; t += 1000 / 60) {
    const ext = profile(t);
    const speed = (Math.abs(ext - prev) * armLength) / (1 / 60);
    prev = ext;
    const p = detector.push(sample(t, ext, speed, elbow));
    if (p) out.push(p);
  }
  return out;
}

describe('classifyPunch', () => {
  const cfg = DEFAULT_PUNCH_CONFIG;
  it('calls a straight elbow a straight punch', () => {
    expect(classifyPunch(165, { x: 0, y: 0, z: -4 }, cfg)).toBe('straight');
  });
  it('calls a bent arm moving upwards an uppercut', () => {
    expect(classifyPunch(80, { x: 0.3, y: -3, z: -0.5 }, cfg)).toBe('uppercut');
  });
  it('calls a bent arm moving sideways a hook', () => {
    expect(classifyPunch(100, { x: -3, y: -0.2, z: -1 }, cfg)).toBe('hook');
  });
});

describe('PunchDetector', () => {
  // Guard at 0.4, a jab to 0.98 over 100 ms (≈3.5 m/s for a 0.6 m arm), back over 200 ms.
  const jab = (start: number) => (t: number) => {
    if (t < start) return 0.4;
    if (t < start + 100) return 0.4 + 0.58 * ((t - start) / 100);
    if (t < start + 300) return 0.98 - 0.58 * ((t - start - 100) / 200);
    return 0.4;
  };

  it('counts one punch for an extension and its retraction', () => {
    const punches = feed(new PunchDetector(), jab(200), 1000);
    expect(punches).toHaveLength(1);
    expect(punches[0]?.kind).toBe('straight');
    expect(punches[0]?.peakSpeed).toBeGreaterThan(DEFAULT_PUNCH_CONFIG.minPeakSpeed);
  });

  it('counts a double jab as two punches', () => {
    const double = (t: number) => {
      if (t < 200) return 0.4;
      if (t < 300) return 0.4 + 0.58 * ((t - 200) / 100); // out
      if (t < 380) return 0.98 - 0.28 * ((t - 300) / 80); // half retract
      if (t < 430) return 0.7 + 0.28 * ((t - 380) / 50); // out again
      if (t < 630) return 0.98 - 0.58 * ((t - 430) / 200);
      return 0.4;
    };
    expect(feed(new PunchDetector(), double, 1200)).toHaveLength(2);
  });

  it('caps physically impossible speeds instead of reporting them', () => {
    // Same jab shape, but a landmark jump covers it within one 60 fps frame (~21 m/s).
    const glitch = (t: number) => (t < 200 ? 0.4 : t < 400 ? 0.98 - 0.58 * ((t - 200) / 200) : 0.4);
    const punches = feed(new PunchDetector(), glitch, 1000);
    expect(punches).toHaveLength(1);
    expect(punches[0]?.peakSpeed).toBeLessThanOrEqual(DEFAULT_PUNCH_CONFIG.maxPlausibleSpeed);
  });

  it('ignores a slow reach to full extension', () => {
    const reach = (t: number) => Math.min(0.98, 0.4 + 0.58 * (t / 1500));
    expect(feed(new PunchDetector(), reach, 2500)).toHaveLength(0);
  });

  it('ignores small fast twitches', () => {
    const twitch = (t: number) => 0.4 + 0.06 * Math.sin(t / 20);
    expect(feed(new PunchDetector(), twitch, 2000)).toHaveLength(0);
  });

  it('still counts a punch when the arm is lost right after its peak', () => {
    const d = new PunchDetector();
    // Rise to full extension, then tracking drops out (arms crossing) before any retraction.
    feed(d, (t) => (t < 200 ? 0.4 : t < 300 ? 0.4 + 0.58 * ((t - 200) / 100) : 0.98), 320);
    expect(d.finish()).not.toBeNull();
  });

  it('does not invent a punch when the arm is lost mid-rise', () => {
    const d = new PunchDetector();
    feed(d, (t) => (t < 200 ? 0.4 : 0.4 + 0.2 * ((t - 200) / 100)), 230);
    expect(d.finish()).toBeNull();
  });

  it('can be reset mid-punch, and the rest of that punch then counts for nothing', () => {
    const d = new PunchDetector();
    const ramp = (t: number) => (t < 100 ? 0.4 : Math.min(0.95, 0.4 + (t - 100) / 200));
    feed(d, ramp, 300);
    expect(d.isActive).toBe(true);
    d.reset();
    expect(d.isActive).toBe(false);
    // The arm now only comes back: no punch may be completed from the discarded state.
    const back = [];
    for (let t = 320; t <= 600; t += 1000 / 60) {
      const p = d.push(sample(t, 0.95 - (t - 320) / 400, 0.5));
      if (p) back.push(p);
    }
    expect(back).toHaveLength(0);
  });

  it('keeps a fast punch, but not a slow reach, when the arm is lost at the peak', () => {
    const jab = new PunchDetector();
    feed(jab, (t) => (t < 100 ? 0.45 : Math.min(0.95, 0.45 + (t - 100) / 250)), 240);
    expect(jab.finish()).not.toBeNull();

    // 0.62 → 0.74 over ~470 ms: 0.26 per second, well under the 0.6/s a punch needs.
    const reach = new PunchDetector();
    feed(reach, (t) => (t < 100 ? 0.62 : Math.min(0.74, 0.62 + ((t - 100) / 470) * 0.12)), 580);
    expect(reach.isActive).toBe(true); // it was being tracked as a possible punch…
    expect(reach.finish()).toBeNull(); // …and is rejected for its speed, not ignored
  });
});
