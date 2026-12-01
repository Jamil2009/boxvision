/**
 * Deterministic synthetic boxer.
 *
 * Generates BlazePose-shaped frames for a scripted round: guard, combinations of the six
 * standard punches, a few dropped-guard moments, and gradual fatigue. The script is the
 * ground truth, so the detector can be measured against it exactly. The app also uses it
 * as a labelled demo that runs without a camera.
 *
 * It is a kinematic model (minimum-jerk hand paths, two-link arm IK), not motion capture:
 * good for regression tests and UI work, never a substitute for real gym footage.
 */
import { LANDMARK_COUNT, LM } from './landmarks';
import { roleOf } from './analyzer';
import type { HandRole, ImageLandmark, PoseFrame, PunchKind, Side, Stance, Vec3 } from './types';

export type ScriptedAction =
  | { type: 'punch'; t: number; side: Side; role: HandRole; kind: PunchKind }
  | { type: 'guardDrop'; t: number; side: Side; role: HandRole; holdMs: number };

export interface SyntheticOptions {
  durationMs: number;
  seed: number;
  stance: Stance;
  /** Standard deviation of landmark noise in world space, metres. */
  noise: number;
  /** How much slower punches get by the end of the round (0.2 = 20 % slower). */
  fatigue: number;
}

export interface SyntheticRoutine {
  durationMs: number;
  actions: ScriptedAction[];
  frameAt(t: number): PoseFrame;
}

export const DEFAULT_SYNTHETIC: SyntheticOptions = {
  durationMs: 90_000,
  seed: 7,
  stance: 'orthodox',
  noise: 0.003,
  fatigue: 0.2,
};

const SEGMENT = 0.3; // upper arm and forearm length, m

/** mulberry32: tiny, fast, seedable PRNG — reproducible runs matter more than quality here. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/** Minimum-jerk profile: the smooth bell-shaped velocity of a human reaching movement. */
const minJerk = (tau: number): number => tau * tau * tau * (10 - 15 * tau + 6 * tau * tau);

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const lerp = (a: Vec3, b: Vec3, s: number): Vec3 =>
  v(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, a.z + (b.z - a.z) * s);

// Positions are written for the athlete's LEFT side (x > 0) and mirrored for the right.
// World frame: metres, origin at the hip centre, y down, z negative towards the camera.
const POSE = {
  shoulder: v(0.19, -0.48, 0),
  hip: v(0.12, 0, 0),
  knee: v(0.14, 0.45, -0.05),
  ankle: v(0.16, 0.88, 0),
  guard: { lead: v(0.1, -0.58, -0.24), rear: v(0.09, -0.56, -0.14) } satisfies Record<
    HandRole,
    Vec3
  >,
  straight: { lead: v(0.02, -0.55, -0.59), rear: v(-0.02, -0.55, -0.58) },
  hook: v(-0.16, -0.55, -0.3),
  uppercutDip: v(0.1, -0.4, -0.16),
  uppercutTop: v(0.04, -0.66, -0.3),
  dropped: v(0.17, -0.28, -0.1),
};

const mirror = (p: Vec3, side: Side): Vec3 => (side === 'left' ? p : v(-p.x, p.y, p.z));

/** Two-link inverse kinematics: where the elbow sits for a given shoulder and wrist. */
function solveElbow(shoulder: Vec3, wrist: Vec3, side: Side): { elbow: Vec3; wrist: Vec3 } {
  let d = Math.hypot(wrist.x - shoulder.x, wrist.y - shoulder.y, wrist.z - shoulder.z);
  const u = v((wrist.x - shoulder.x) / d, (wrist.y - shoulder.y) / d, (wrist.z - shoulder.z) / d);
  const maxReach = 2 * SEGMENT * 0.997;
  if (d > maxReach) d = maxReach;
  const reached = v(shoulder.x + u.x * d, shoulder.y + u.y * d, shoulder.z + u.z * d);

  // Elbows hang down, slightly outwards and back.
  const hint = v(side === 'left' ? 0.5 : -0.5, 1, 0.4);
  const along = hint.x * u.x + hint.y * u.y + hint.z * u.z;
  const perp = v(hint.x - along * u.x, hint.y - along * u.y, hint.z - along * u.z);
  const pl = Math.hypot(perp.x, perp.y, perp.z) || 1;
  const h = Math.sqrt(Math.max(0, SEGMENT * SEGMENT - (d / 2) * (d / 2)));
  const elbow = v(
    shoulder.x + (u.x * d) / 2 + (perp.x / pl) * h,
    shoulder.y + (u.y * d) / 2 + (perp.y / pl) * h,
    shoulder.z + (u.z * d) / 2 + (perp.z / pl) * h,
  );
  return { elbow, wrist: reached };
}

interface Keyframe {
  t: number;
  pos: Vec3;
}

const COMBOS: readonly string[][] = [
  ['1'],
  ['1', '2'],
  ['1', '1', '2'],
  ['1', '2', '3'],
  ['2', '3', '2'],
  ['1', '6', '3'],
  ['5', '2'],
  ['1', '2', '3', '2'],
];

const NUMBERED: Record<string, { role: HandRole; kind: PunchKind }> = {
  '1': { role: 'lead', kind: 'straight' },
  '2': { role: 'rear', kind: 'straight' },
  '3': { role: 'lead', kind: 'hook' },
  '4': { role: 'rear', kind: 'hook' },
  '5': { role: 'lead', kind: 'uppercut' },
  '6': { role: 'rear', kind: 'uppercut' },
};

const TIMING: Record<PunchKind, { out: number; hold: number; back: number }> = {
  straight: { out: 150, hold: 40, back: 200 },
  hook: { out: 130, hold: 40, back: 220 },
  uppercut: { out: 150, hold: 40, back: 220 },
};
const UPPERCUT_DIP_MS = 140;

export function createSyntheticRoutine(options: Partial<SyntheticOptions> = {}): SyntheticRoutine {
  const opts: SyntheticOptions = { ...DEFAULT_SYNTHETIC, ...options };
  const rand = rng(opts.seed);
  const sideOf = (role: HandRole): Side =>
    (['left', 'right'] as const).find((s) => roleOf(s, opts.stance) === role) ?? 'left';

  const guardOf = (side: Side): Vec3 => mirror(POSE.guard[roleOf(side, opts.stance)], side);
  const keyframes: Record<Side, Keyframe[]> = {
    left: [{ t: 0, pos: guardOf('left') }],
    right: [{ t: 0, pos: guardOf('right') }],
  };
  const actions: ScriptedAction[] = [];

  const push = (side: Side, t: number, pos: Vec3): void => {
    const list = keyframes[side];
    const last = list[list.length - 1];
    if (last && t <= last.t) throw new Error('Synthetic keyframes must be strictly increasing');
    list.push({ t, pos });
  };

  /** Schedules one punch; returns when that hand is back in guard. */
  const schedulePunch = (t: number, role: HandRole, kind: PunchKind): number => {
    const side = sideOf(role);
    const slow = 1 + opts.fatigue * (t / opts.durationMs);
    const timing = TIMING[kind];
    const out = timing.out * slow;
    const back = timing.back * slow;
    const guard = guardOf(side);
    push(side, t, guard);
    let cursor = t;
    if (kind === 'uppercut') {
      cursor += UPPERCUT_DIP_MS * slow;
      push(side, cursor, mirror(POSE.uppercutDip, side));
    }
    const target =
      kind === 'straight' ? POSE.straight[role] : kind === 'hook' ? POSE.hook : POSE.uppercutTop;
    cursor += out;
    push(side, cursor, mirror(target, side));
    cursor += timing.hold;
    push(side, cursor, mirror(target, side));
    cursor += back;
    push(side, cursor, guard);
    actions.push({ type: 'punch', t, side, role, kind });
    return cursor;
  };

  const dropAt = new Set([0.3, 0.62, 0.85].map((f) => Math.round(f * opts.durationMs)));
  const pendingDrops = [...dropAt].sort((a, b) => a - b);
  let t = 1500;
  let dropRole: HandRole = 'rear';

  while (t + 2500 < opts.durationMs) {
    const nextDrop = pendingDrops[0];
    if (nextDrop !== undefined && t >= nextDrop) {
      pendingDrops.shift();
      const side = sideOf(dropRole);
      const holdMs = 1200;
      push(side, t, guardOf(side));
      push(side, t + 250, mirror(POSE.dropped, side));
      push(side, t + 250 + holdMs, mirror(POSE.dropped, side));
      push(side, t + 250 + holdMs + 300, guardOf(side));
      actions.push({ type: 'guardDrop', t, side, role: dropRole, holdMs });
      dropRole = dropRole === 'rear' ? 'lead' : 'rear';
      t += 250 + holdMs + 300 + 900;
      continue;
    }

    const combo = COMBOS[Math.floor(rand() * COMBOS.length)] ?? ['1'];
    const busyUntil: Record<HandRole, number> = { lead: 0, rear: 0 };
    let start = t;
    for (const code of combo) {
      const { role, kind } = NUMBERED[code] ?? { role: 'lead', kind: 'straight' };
      start = Math.max(start, busyUntil[role] + 60);
      const end = schedulePunch(start, role, kind);
      busyUntil[role] = end;
      // The other hand may fire while this one is still retracting.
      start += (end - start) * 0.6;
    }
    t = Math.max(busyUntil.lead, busyUntil.rear) + 1400 + rand() * 1200;
  }

  const wristAt = (side: Side, time: number): Vec3 => {
    const list = keyframes[side];
    // Binary search for the last keyframe at or before `time`.
    let lo = 0;
    let hi = list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((list[mid]?.t ?? Infinity) <= time) lo = mid;
      else hi = mid - 1;
    }
    const i = lo;
    const a = list[i];
    const b = list[i + 1];
    if (!a) return guardOf(side);
    if (!b) return a.pos;
    return lerp(a.pos, b.pos, minJerk((time - a.t) / (b.t - a.t)));
  };

  const frameAt = (time: number): PoseFrame => {
    const noiseRand = rng(opts.seed * 1_000_003 + Math.round(time * 7.3));
    const jitter = (p: Vec3, k = 1): Vec3 =>
      v(
        p.x + gaussian(noiseRand) * opts.noise * k,
        p.y + gaussian(noiseRand) * opts.noise * k,
        p.z + gaussian(noiseRand) * opts.noise * k,
      );

    const world: Vec3[] = Array.from({ length: LANDMARK_COUNT }, () => v(0, 0, 0));
    for (const side of ['left', 'right'] as const) {
      const shoulder = mirror(POSE.shoulder, side);
      const { elbow, wrist } = solveElbow(shoulder, wristAt(side, time), side);
      const L = side === 'left';
      world[L ? LM.leftShoulder : LM.rightShoulder] = shoulder;
      world[L ? LM.leftElbow : LM.rightElbow] = elbow;
      world[L ? LM.leftWrist : LM.rightWrist] = wrist;
      world[L ? LM.leftHip : LM.rightHip] = mirror(POSE.hip, side);
      world[L ? LM.leftKnee : LM.rightKnee] = mirror(POSE.knee, side);
      world[L ? LM.leftAnkle : LM.rightAnkle] = mirror(POSE.ankle, side);
      // Fingers (17–22) follow the wrist; feet (29–32) follow the ankle.
      for (const i of L ? [17, 19, 21] : [18, 20, 22]) world[i] = wrist;
      for (const i of L ? [29, 31] : [30, 32]) world[i] = mirror(POSE.ankle, side);
    }
    const nose = v(0, -0.71, -0.09);
    for (let i = 0; i <= 8; i++) world[i] = nose; // eyes and ears sit on the head
    world[LM.mouthLeft] = v(0.03, -0.66, -0.08);
    world[LM.mouthRight] = v(-0.03, -0.66, -0.08);

    const noisyWorld = world.map((p) => jitter(p));

    // Project to a 16:9 frame as the recommended camera sees it: turned ~30° towards the lead
    // shoulder, with weak perspective so punches towards the lens read clearly, plus a gentle
    // bounce of a boxer on their feet. World coordinates are untouched, so this only changes
    // the picture, never the analysis.
    const yaw = ((opts.stance === 'orthodox' ? 1 : -1) * 30 * Math.PI) / 180;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const sway = 0.015 * Math.sin((2 * Math.PI * 0.7 * time) / 1000);
    const bob = 0.006 * Math.sin((2 * Math.PI * 1.4 * time) / 1000);
    const aspect = 9 / 16;
    const image: ImageLandmark[] = noisyWorld.map((p) => {
      const x = p.x * cos + p.z * sin;
      const z = p.z * cos - p.x * sin;
      const persp = 1 / (1 + 0.3 * z);
      return {
        x: 0.5 + x * 0.5 * aspect * persp + sway,
        y: 0.48 + (p.y + 0.1) * 0.5 * persp + bob,
        z: z * 0.5,
        visibility: 0.97,
      };
    });

    return { t: time, image, world: noisyWorld };
  };

  return { durationMs: opts.durationMs, actions, frameAt };
}
