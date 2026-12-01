import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { isGuideDismissed, setGuideDismissed } from '../app/guideStorage';
import { Icon } from './Icon';

/**
 * Camera set-up guide, shown before the first camera round or video analysis.
 *
 * The rules come from real footage: a clip filmed from behind and one in pure profile (the
 * far arm hidden by the body) were the two where punch counting failed. Every illustration is
 * inline SVG animated with CSS (transform/opacity only) and stops under reduced motion.
 */

interface Step {
  title: string;
  points: ReactNode[];
  art: ReactNode;
}

const STEPS: Step[] = [
  {
    title: 'Film from the front, at a slight angle',
    points: [
      <>
        Put the phone <strong>2–3 m</strong> away, turned about <strong>30°</strong> towards your
        lead shoulder.
      </>,
      <>
        <strong>Not from behind</strong>: your body hides both arms.
      </>,
      <>
        <strong>Not straight from the side</strong>: the far arm disappears behind you.
      </>,
    ],
    art: <TopDownArt />,
  },
  {
    title: 'Lens at chest height, phone steady',
    points: [
      <>
        Raise the phone to about <strong>chest height</strong> (1.2–1.4 m), lens level.
      </>,
      <>
        Use a tripod, or lean the phone against something solid. A moving camera looks like moving
        punches.
      </>,
    ],
    art: <SideViewArt />,
  },
  {
    title: 'Keep your whole upper body in frame',
    points: [
      <>
        Head, <strong>both arms at full reach</strong> and your hips must stay inside the frame.
      </>,
      <>Throw a long jab once and check your glove doesn’t leave the picture.</>,
    ],
    art: <FramingArt />,
  },
  {
    title: 'Light in front, 60 fps, landscape',
    points: [
      <>Face the light. A bright window behind you turns you into a silhouette.</>,
      <>
        Record in <strong>landscape</strong> at <strong>60 fps</strong> if your phone allows it:
        fast punches blur at 30.
      </>,
    ],
    art: <LightArt />,
  },
];

interface SetupGuideProps {
  open: boolean;
  /** Label of the final button, e.g. "Start camera" or "Choose video". */
  finishLabel: string;
  onFinish: () => void;
  onClose: () => void;
}

export function SetupGuide({ open, finishLabel, onFinish, onClose }: SetupGuideProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [dontShow, setDontShow] = useState(isGuideDismissed);
  const titleId = useId();
  const checkboxId = useId();

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      setStep(0);
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  const current = STEPS[step] ?? STEPS[0];
  if (!current) return null;
  const last = step === STEPS.length - 1;

  const finish = (): void => {
    setGuideDismissed(dontShow);
    onFinish();
  };

  return (
    <dialog
      ref={dialogRef}
      className="guide"
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="guide__art" aria-hidden="true" key={step}>
        {current.art}
      </div>
      <div className="guide__body">
        <p className="guide__eyebrow tabular">
          Camera set-up · {step + 1} of {STEPS.length}
        </p>
        <h2 id={titleId} className="guide__title">
          {current.title}
        </h2>
        <ul className="guide__points">
          {current.points.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>

        <div className="guide__dots" role="tablist" aria-label="Guide steps">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={i === step}
              aria-label={`Step ${i + 1}: ${s.title}`}
              className="guide__dot"
              onClick={() => {
                setStep(i);
              }}
            />
          ))}
        </div>

        <div className="guide__footer">
          <label className="guide__check" htmlFor={checkboxId}>
            <input
              id={checkboxId}
              type="checkbox"
              checked={dontShow}
              onChange={(e) => {
                setDontShow(e.target.checked);
              }}
            />
            Don’t show before every round
          </label>
          <div className="guide__nav">
            <button type="button" className="btn btn--secondary btn--sm" onClick={onClose}>
              Close
            </button>
            {step > 0 && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => {
                  setStep(step - 1);
                }}
              >
                Back
              </button>
            )}
            {last ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={finish}>
                {finishLabel}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  setStep(step + 1);
                }}
              >
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}

// ── Illustrations ──────────────────────────────────────────────────────────────
// Shared palette: ink #f0efec, muted #898781, lines #383835, lead #3987e5, rear #d95926,
// good #0ca30c, warning #fab219, critical #d03b3b.

function Phone({
  x,
  y,
  rotate = 0,
  tone = 'ok',
}: {
  x: number;
  y: number;
  rotate?: number;
  tone?: 'ok' | 'bad';
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect
        x={-8}
        y={-13}
        width={16}
        height={26}
        rx={3}
        fill="#1a1a19"
        stroke={tone === 'ok' ? '#f0efec' : '#898781'}
        strokeWidth={2}
      />
      <circle cx={6} cy={0} r={2} fill={tone === 'ok' ? '#3987e5' : '#898781'} />
    </g>
  );
}

function Mark({ x, y, ok, label }: { x: number; y: number; ok: boolean; label: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={11} fill={ok ? '#0ca30c' : '#d03b3b'} />
      {ok ? (
        <path
          d="M-5 0 l3.5 3.5 L5 -4"
          stroke="#fff"
          strokeWidth={2.2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
      )}
      <text y={27} textAnchor="middle" className="guide-svg__label">
        {label}
      </text>
    </g>
  );
}

/** Top-down: boxer in the middle, the good camera position in front, two bad ones. */
function TopDownArt() {
  const bx = 300;
  const by = 150;
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      {/* Field of view from the good camera position */}
      <path
        className="guide-anim-pulse"
        d={`M96 150 L${bx + 40} 72 L${bx + 40} 228 Z`}
        fill="#3987e5"
        opacity={0.14}
      />

      {/* Distance */}
      <line x1={104} y1={250} x2={bx - 6} y2={250} stroke="#383835" strokeWidth={1} />
      <line x1={104} y1={244} x2={104} y2={256} stroke="#383835" />
      <line x1={bx - 6} y1={244} x2={bx - 6} y2={256} stroke="#383835" />
      <text x={(104 + bx) / 2} y={268} textAnchor="middle" className="guide-svg__label">
        2–3 m
      </text>

      {/* Boxer from above, turned so the lead shoulder faces the camera */}
      <g transform={`translate(${bx} ${by}) rotate(-30) scale(1.45)`}>
        {/* Shoulders across, facing left (towards the camera) */}
        <ellipse rx={11} ry={30} fill="#2c2c2a" stroke="#c3c2b7" strokeWidth={1.5} />
        <circle r={11} fill="#383835" stroke="#c3c2b7" strokeWidth={1.5} />
        <g className="guide-anim-jab">
          <line
            x1={-10}
            y1={-10}
            x2={-40}
            y2={-8}
            stroke="#3987e5"
            strokeWidth={4}
            strokeLinecap="round"
          />
          <circle cx={-44} cy={-8} r={6} fill="#3987e5" />
        </g>
        <line
          x1={10}
          y1={-10}
          x2={-14}
          y2={6}
          stroke="#d95926"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <circle cx={-18} cy={8} r={6} fill="#d95926" />
      </g>

      {/* Angle annotation */}
      <path
        d={`M${bx - 70} ${by} A70 70 0 0 1 ${bx - 61} ${by - 35}`}
        stroke="#898781"
        strokeWidth={1}
        fill="none"
      />
      <text x={bx - 92} y={by - 18} className="guide-svg__label">
        30°
      </text>

      <Phone x={90} y={150} />
      <Mark x={90} y={112} ok label="" />
      <text x={90} y={186} textAnchor="middle" className="guide-svg__label">
        best spot
      </text>
      <text x={bx} y={by + 66} textAnchor="middle" className="guide-svg__label">
        you
      </text>

      {/* Bad positions */}
      <g className="guide-anim-ghost">
        <Phone x={430} y={150} rotate={180} tone="bad" />
        <Mark x={430} y={195} ok={false} label="behind" />
      </g>
      <g className="guide-anim-ghost guide-anim-ghost--late">
        <Phone x={bx + 20} y={34} rotate={90} tone="bad" />
        <Mark x={bx + 60} y={34} ok={false} label="" />
        <text x={bx + 80} y={38} className="guide-svg__label">
          side-on
        </text>
      </g>
    </svg>
  );
}

/** Side elevation: tripod at chest height, boxer jabbing. */
function SideViewArt() {
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      <line x1={20} y1={262} x2={460} y2={262} stroke="#383835" strokeWidth={1.5} />

      {/* Tripod + phone */}
      <g>
        <line x1={110} y1={140} x2={110} y2={200} stroke="#898781" strokeWidth={3} />
        <line x1={110} y1={200} x2={84} y2={262} stroke="#898781" strokeWidth={3} />
        <line x1={110} y1={200} x2={136} y2={262} stroke="#898781" strokeWidth={3} />
        <rect
          x={102}
          y={118}
          width={16}
          height={26}
          rx={3}
          fill="#1a1a19"
          stroke="#f0efec"
          strokeWidth={2}
        />
        <circle cx={114} cy={131} r={2} fill="#3987e5" />
      </g>

      {/* Field of view: head to knees */}
      <path
        className="guide-anim-pulse"
        d="M118 131 L380 40 L380 238 Z"
        fill="#3987e5"
        opacity={0.12}
      />
      <line x1={118} y1={131} x2={330} y2={131} stroke="#3987e5" strokeWidth={1.5} />

      {/* Height marker */}
      <line x1={58} y1={131} x2={58} y2={262} stroke="#383835" />
      <line x1={52} y1={131} x2={64} y2={131} stroke="#383835" />
      <text x={20} y={196} className="guide-svg__label" transform="rotate(-90 40 196)">
        1.2–1.4 m
      </text>

      {/* Boxer (side view, facing the camera at left) */}
      <g stroke="#c3c2b7" strokeWidth={4} strokeLinecap="round" fill="none">
        <circle cx={340} cy={72} r={16} fill="#2c2c2a" />
        <line x1={342} y1={90} x2={348} y2={170} />
        <line x1={348} y1={170} x2={330} y2={262} />
        <line x1={348} y1={170} x2={372} y2={262} />
        <line x1={344} y1={112} x2={326} y2={140} stroke="#d95926" />
        <line x1={326} y1={140} x2={322} y2={104} stroke="#d95926" />
      </g>
      <g className="guide-anim-jab-side">
        <line
          x1={340}
          y1={112}
          x2={312}
          y2={124}
          stroke="#3987e5"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <line
          x1={312}
          y1={124}
          x2={300}
          y2={108}
          stroke="#3987e5"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <circle cx={298} cy={106} r={7} fill="#3987e5" />
      </g>
      <text x={362} y={135} className="guide-svg__label">
        chest
      </text>
    </svg>
  );
}

/** What the phone screen should show: whole upper body, both arms inside the frame. */
function FramingArt() {
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      <rect
        x={70}
        y={30}
        width={340}
        height={210}
        rx={18}
        fill="#0d0d0d"
        stroke="#c3c2b7"
        strokeWidth={3}
      />
      <rect x={84} y={44} width={312} height={182} rx={6} fill="#141413" />
      {/* Safe area */}
      <rect
        x={110}
        y={56}
        width={260}
        height={160}
        rx={4}
        fill="none"
        stroke="#0ca30c"
        strokeWidth={1.5}
        opacity={0.7}
      />

      <g stroke="#c3c2b7" strokeWidth={4} strokeLinecap="round" fill="none">
        <circle cx={240} cy={84} r={15} fill="#2c2c2a" />
        <line x1={240} y1={100} x2={240} y2={176} />
        <line x1={214} y1={112} x2={266} y2={112} />
        <line x1={222} y1={176} x2={258} y2={176} />
        <line x1={226} y1={176} x2={220} y2={218} />
        <line x1={254} y1={176} x2={260} y2={218} />
      </g>
      <g className="guide-anim-jab-front-lead">
        <line
          x1={266}
          y1={112}
          x2={292}
          y2={132}
          stroke="#3987e5"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <line
          x1={292}
          y1={132}
          x2={272}
          y2={92}
          stroke="#3987e5"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <circle cx={270} cy={88} r={7} fill="#3987e5" />
      </g>
      <g className="guide-anim-jab-front-rear">
        <line
          x1={214}
          y1={112}
          x2={190}
          y2={134}
          stroke="#d95926"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <line
          x1={190}
          y1={134}
          x2={210}
          y2={94}
          stroke="#d95926"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <circle cx={212} cy={90} r={7} fill="#d95926" />
      </g>

      <text x={418} y={88} className="guide-svg__label">
        head
      </text>
      <text x={418} y={196} className="guide-svg__label">
        hips
      </text>
      <text x={240} y={268} textAnchor="middle" className="guide-svg__label">
        both gloves stay inside the green box
      </text>
    </svg>
  );
}

/** Light from the front vs a window behind, plus capture settings. */
function LightArt() {
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      {/* Good: lamp in front */}
      <g transform="translate(40 40)">
        <rect width={180} height={170} rx={12} fill="#1a1a19" stroke="#2c2c2a" />
        <g className="guide-anim-glow">
          <circle cx={34} cy={40} r={14} fill="#fab219" />
          <path d="M48 46 L120 80 L120 130 L48 54 Z" fill="#fab219" opacity={0.12} />
        </g>
        <g stroke="#f0efec" strokeWidth={4} strokeLinecap="round" fill="none">
          <circle cx={132} cy={70} r={13} fill="#c3c2b7" />
          <line x1={132} y1={84} x2={132} y2={140} />
          <line x1={132} y1={100} x2={112} y2={90} />
          <line x1={132} y1={100} x2={150} y2={90} />
        </g>
        <Mark x={90} y={150} ok label="" />
      </g>

      {/* Bad: window behind → silhouette */}
      <g transform="translate(260 40)">
        <rect width={180} height={170} rx={12} fill="#1a1a19" stroke="#2c2c2a" />
        <rect x={60} y={20} width={90} height={90} rx={4} fill="#f0efec" opacity={0.85} />
        <g stroke="#0d0d0d" strokeWidth={5} strokeLinecap="round" fill="none">
          <circle cx={105} cy={70} r={13} fill="#0d0d0d" />
          <line x1={105} y1={84} x2={105} y2={140} />
          <line x1={105} y1={100} x2={85} y2={90} />
          <line x1={105} y1={100} x2={123} y2={90} />
        </g>
        <Mark x={90} y={150} ok={false} label="" />
      </g>

      {/* Capture settings */}
      <g transform="translate(120 248)">
        <rect width={92} height={30} rx={15} fill="#222220" stroke="#383835" />
        <text x={46} y={20} textAnchor="middle" className="guide-svg__chip">
          60 fps
        </text>
      </g>
      <g transform="translate(232 248)">
        <rect width={128} height={30} rx={15} fill="#222220" stroke="#383835" />
        <g className="guide-anim-rotate" transform="translate(24 15)">
          <rect
            x={-10}
            y={-6}
            width={20}
            height={12}
            rx={2}
            fill="none"
            stroke="#f0efec"
            strokeWidth={1.8}
          />
        </g>
        <text x={78} y={20} textAnchor="middle" className="guide-svg__chip">
          landscape
        </text>
      </g>
    </svg>
  );
}

/** Small "how to film" link used next to the input buttons. */
export function GuideLink({
  onClick,
  label = 'How to set up the camera',
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button type="button" className="guide-link" onClick={onClick}>
      <Icon name="camera" size={14} />
      {label}
    </button>
  );
}
