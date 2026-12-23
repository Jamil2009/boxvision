/**
 * The lesson demo: a drawn boxer in profile throwing the lesson's punches at a focus mitt, on a
 * loop, at full or slow speed. Poses are joint positions; the animation interpolates between
 * them with requestAnimationFrame. Under reduced motion it shows the first punch, still.
 *
 * Profile facing right, orthodox: the lead (far) arm is blue and drawn behind the body, the
 * rear (near) arm orange, in front: the app's hand colours.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';

type P = [number, number];

interface Pose {
  leadElbow: P;
  leadGlove: P;
  rearElbow: P;
  rearGlove: P;
  /** How far the rear shoulder turns forward (straight rear punches and hooks). */
  turn: number;
  /** Upper body forward, units. */
  lean: number;
  /** Knee bend before an uppercut, units down. */
  dip: number;
}

const GUARD: Pose = {
  leadElbow: [10, -131],
  leadGlove: [24, -170],
  rearElbow: [-6, -128],
  rearGlove: [12, -166],
  turn: 0,
  lean: 0,
  dip: 0,
};

/** The pose at impact for each punch number, and the one just before it (uppercuts dip). */
const STRIKE: Record<number, { wind?: Partial<Pose>; hit: Partial<Pose> }> = {
  1: { hit: { leadElbow: [36, -161], leadGlove: [64, -164], lean: 3 } },
  2: {
    hit: {
      rearElbow: [34, -160],
      rearGlove: [64, -163],
      leadElbow: [6, -134],
      leadGlove: [18, -172],
      turn: 10,
      lean: 6,
    },
  },
  3: {
    wind: { leadElbow: [18, -142], leadGlove: [30, -160] },
    hit: { leadElbow: [32, -158], leadGlove: [46, -164], lean: 2, turn: -4 },
  },
  4: {
    wind: { rearElbow: [4, -140], rearGlove: [16, -158] },
    hit: { rearElbow: [30, -157], rearGlove: [44, -163], turn: 12, lean: 4 },
  },
  5: {
    wind: { leadElbow: [12, -126], leadGlove: [20, -146], dip: 7 },
    hit: { leadElbow: [26, -142], leadGlove: [38, -180], lean: 2 },
  },
  6: {
    wind: { rearElbow: [0, -124], rearGlove: [10, -144], dip: 7 },
    hit: { rearElbow: [24, -140], rearGlove: [38, -180], turn: 8, lean: 4 },
  },
};

/** Where the coach holds the mitt for each punch: straight ahead, to the side, or low. */
const MITT: Record<number, { at: P; angle: number }> = {
  1: { at: [76, -164], angle: 0 },
  2: { at: [76, -163], angle: 0 },
  3: { at: [52, -165], angle: 60 },
  4: { at: [50, -164], angle: 60 },
  5: { at: [44, -192], angle: 90 },
  6: { at: [44, -192], angle: 90 },
};

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const mixP = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const ease = (k: number): number => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

function blend(a: Pose, b: Pose, k: number): Pose {
  const e = ease(Math.min(1, Math.max(0, k)));
  return {
    leadElbow: mixP(a.leadElbow, b.leadElbow, e),
    leadGlove: mixP(a.leadGlove, b.leadGlove, e),
    rearElbow: mixP(a.rearElbow, b.rearElbow, e),
    rearGlove: mixP(a.rearGlove, b.rearGlove, e),
    turn: mix(a.turn, b.turn, e),
    lean: mix(a.lean, b.lean, e),
    dip: mix(a.dip, b.dip, e),
  };
}

interface Key {
  t: number;
  pose: Pose;
  /** The punch this key belongs to (index into the sequence), for the label and the mitt. */
  step: number;
  /** True at impact: the mitt flashes. */
  hit?: boolean;
}

/** Keyframes for one loop of the sequence at normal speed, ms. */
function timeline(sequence: readonly number[]): { keys: Key[]; total: number } {
  const keys: Key[] = [{ t: 0, pose: GUARD, step: 0 }];
  let t = 500;
  sequence.forEach((n, step) => {
    const s = STRIKE[n] ?? STRIKE[1];
    if (!s) return;
    keys.push({ t, pose: GUARD, step });
    if (s.wind) {
      t += 140;
      keys.push({ t, pose: { ...GUARD, ...s.wind }, step });
    }
    t += 130;
    keys.push({ t, pose: { ...GUARD, ...s.hit }, step, hit: true });
    t += 110;
    keys.push({ t, pose: { ...GUARD, ...s.hit }, step });
    t += 170;
    keys.push({ t, pose: GUARD, step });
    t += 180;
  });
  t += 900;
  keys.push({ t, pose: GUARD, step: Math.max(0, sequence.length - 1) });
  return { keys, total: t };
}

function poseAt(keys: readonly Key[], t: number): { pose: Pose; step: number; hitAgo: number } {
  let lastHit = -Infinity;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (!a || !b) continue;
    if (a.hit) lastHit = a.t;
    if (t <= b.t) {
      const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
      return { pose: blend(a.pose, b.pose, k), step: b.step, hitAgo: t - lastHit };
    }
  }
  const last = keys[keys.length - 1];
  return { pose: last?.pose ?? GUARD, step: last?.step ?? 0, hitAgo: Infinity };
}

const SKIN = '#d9a27a';

function Arm({
  shoulder,
  elbow,
  glove,
  colour,
}: {
  shoulder: P;
  elbow: P;
  glove: P;
  colour: string;
}) {
  return (
    <g>
      <path
        d={`M${shoulder.join(' ')} L${elbow.join(' ')} L${glove.join(' ')}`}
        stroke={SKIN}
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx={glove[0]} cy={glove[1]} r={10} fill={colour} />
      <circle cx={glove[0] - 2.5} cy={glove[1] - 3} r={3} fill="#fff" opacity={0.25} />
    </g>
  );
}

/** The boxer in a pose, feet at (0, 0), facing right. */
function Figure({ pose }: { pose: Pose }) {
  const { lean, dip, turn } = pose;
  const up = (p: P): P => [p[0] + lean, p[1] + dip];
  const leadShoulder: P = up([6, -157]);
  const rearShoulder: P = up([-4 + turn, -156]);
  const hipY = -94 + dip;
  return (
    <g>
      {/* Lead (far) arm behind the body */}
      <Arm
        shoulder={leadShoulder}
        elbow={up(pose.leadElbow)}
        glove={up(pose.leadGlove)}
        colour="#3987e5"
      />
      {/* Legs: lead in front, rear behind; knees bend with the dip */}
      <path
        d={`M${-6} ${hipY} L${-16 - dip * 0.6} ${-50 + dip * 0.4} L-30 -6`}
        stroke={SKIN}
        strokeWidth={11}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d={`M4 ${hipY} L${14 + dip * 0.8} ${-50 + dip * 0.4} L26 -6`}
        stroke={SKIN}
        strokeWidth={11}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <ellipse cx={-30} cy={-3} rx={10} ry={5} fill="#f0efec" />
      <ellipse cx={28} cy={-3} rx={10} ry={5} fill="#f0efec" />
      <path
        d={`M-15 ${-117 + dip} L15 ${-117 + dip} L19 ${-76 + dip} L-18 ${-76 + dip} Z`}
        fill="#3d4458"
      />
      <rect x={-15} y={-120 + dip} width={30} height={5} rx={2} fill="#e6e4de" />
      {/* Torso leans with the punch */}
      <g transform={`translate(${lean} ${dip})`}>
        <path
          d={`M12 -163 C17 -142 15 -126 13 -116 L${-14} -116 C-17 -128 -17 -146 ${-12 + turn * 0.4} -163 C-4 -167 6 -167 12 -163 Z`}
          fill="#e6e4de"
        />
        <rect x={-5} y={-176} width={10} height={14} fill="#b9835c" />
        <ellipse cx={2} cy={-188} rx={12} ry={15} fill={SKIN} />
        <path d="M13 -190 L18 -184 L12 -182 Z" fill={SKIN} />
        <path d="M12 -194 C10 -208 -16 -208 -12 -184 C-9 -192 2 -197 12 -194 Z" fill="#2b211c" />
        <circle cx={8} cy={-190} r={1.5} fill="#2b211c" />
      </g>
      {/* Rear (near) arm in front */}
      <Arm
        shoulder={rearShoulder}
        elbow={up(pose.rearElbow)}
        glove={up(pose.rearGlove)}
        colour="#d95926"
      />
    </g>
  );
}

function Mitt({ at, angle, flash }: { at: P; angle: number; flash: number }) {
  return (
    <g transform={`translate(${at[0]} ${at[1]}) rotate(${angle})`}>
      <circle r={18 + flash * 6} fill="#fab219" opacity={flash * 0.35} />
      <rect x={-4} y={-15} width={12} height={30} rx={6} fill="#c9c4b5" />
      <circle cx={-1} r={7} fill="#8a1f1f" />
    </g>
  );
}

/** One punch at the moment of impact, still: the pictures of the static pages. */
export function MoveStill({ punch, label }: { punch: number; label: string }) {
  const mitt = MITT[punch];
  return (
    <svg viewBox="30 16 230 232" role="img" aria-label={label}>
      <rect x={30} y={236} width={230} height={12} fill="#161614" />
      <g transform="translate(118 236)">
        {mitt && <Mitt at={mitt.at} angle={mitt.angle} flash={0.6} />}
        <Figure pose={{ ...GUARD, ...STRIKE[punch]?.hit }} />
      </g>
    </svg>
  );
}

const reduceMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function MoveDemo({ sequence }: { sequence: readonly number[] }) {
  const { t } = useI18n();
  const [slow, setSlow] = useState(true);
  const { keys, total } = useMemo(() => timeline(sequence.length ? sequence : [1]), [sequence]);
  const [now, setNow] = useState(0);
  const [still] = useState(reduceMotion);
  const slowRef = useRef(slow);
  useEffect(() => {
    slowRef.current = slow;
  }, [slow]);

  useEffect(() => {
    if (still) return;
    let raf = 0;
    let clock = 0;
    let last = performance.now();
    const tick = (ts: number): void => {
      const dt = ts - last;
      last = ts;
      clock = (clock + dt * (slowRef.current ? 0.4 : 1)) % total;
      setNow(clock);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [keys, total, still]);

  // Under reduced motion: still, the first punch at impact.
  const shown = still ? (keys.find((k) => k.hit)?.t ?? 0) : now;
  const { pose, step, hitAgo } = poseAt(keys, shown);
  const n = sequence[step] ?? sequence[0] ?? 1;
  const mitt = MITT[n] ?? MITT[1];
  const flash = Math.max(0, 1 - hitAgo / 260);

  return (
    <figure className="move-demo">
      <svg
        viewBox="30 16 230 232"
        className="move-demo__svg"
        role="img"
        aria-label={sequence.map((x) => t.course.numbers[x - 1]).join(', ')}
      >
        <rect x={30} y={236} width={230} height={12} fill="#161614" />
        <g transform="translate(118 236)">
          {mitt && <Mitt at={mitt.at} angle={mitt.angle} flash={flash} />}
          <Figure pose={pose} />
        </g>
      </svg>
      <figcaption className="move-demo__bar">
        <span className="move-demo__seq">
          {sequence.map((x, i) => (
            <span
              key={i}
              className={`move-demo__num move-demo__num--${x % 2 ? 'lead' : 'rear'}${i === step ? ' move-demo__num--on' : ''}`}
            >
              {x}
            </span>
          ))}
          <span className="move-demo__name">{t.course.numbers[n - 1]}</span>
        </span>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          aria-pressed={slow}
          onClick={() => {
            setSlow(!slow);
          }}
        >
          {slow ? t.course.normal : t.course.slow}
        </button>
      </figcaption>
    </figure>
  );
}
