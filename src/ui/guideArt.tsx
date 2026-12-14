/**
 * Illustrations for the camera set-up guide (SetupGuide.tsx): a drawn boxer, seen the way the
 * phone would see him, so each rule is a picture rather than a diagram. Inline SVG; motion is
 * CSS (opacity/transform only) and stops under reduced motion.
 *
 * Gloves keep the app's hand colours: lead blue, rear orange.
 */
import type { ReactNode } from 'react';
import { useI18n } from '../i18n/context';

const C = {
  skin: '#d9a27a',
  skinShade: '#b9835c',
  hair: '#2b211c',
  top: '#e6e4de',
  topShade: '#bdbab2',
  shorts: '#3d4458',
  band: '#e6e4de',
  shoe: '#f0efec',
  lead: '#3987e5',
  rear: '#d95926',
  ink: '#f0efec',
  muted: '#898781',
  line: '#383835',
  screen: '#11110f',
  good: '#0ca30c',
  bad: '#d03b3b',
  light: '#fab219',
};

/** An arm: upper arm and forearm as thick round strokes, the glove a ball with a cuff. */
function Arm({
  shoulder,
  elbow,
  glove,
  colour,
  silhouette,
}: {
  shoulder: [number, number];
  elbow: [number, number];
  glove: [number, number];
  colour: string;
  silhouette?: boolean;
}) {
  const skin = silhouette ? '#050505' : C.skin;
  return (
    <g>
      <path
        d={`M${shoulder.join(' ')} L${elbow.join(' ')} L${glove.join(' ')}`}
        stroke={skin}
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx={glove[0]} cy={glove[1]} r={9.5} fill={silhouette ? '#050505' : colour} />
      {!silhouette && (
        <circle cx={glove[0] - 2.5} cy={glove[1] - 3} r={3} fill="#fff" opacity={0.25} />
      )}
    </g>
  );
}

function Leg({
  hip,
  knee,
  foot,
  silhouette,
}: {
  hip: number[];
  knee: number[];
  foot: number[];
  silhouette?: boolean;
}) {
  return (
    <g>
      <path
        d={`M${hip.join(' ')} L${knee.join(' ')} L${foot.join(' ')}`}
        stroke={silhouette ? '#050505' : C.skin}
        strokeWidth={11}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <ellipse
        cx={foot[0] ?? 0}
        cy={(foot[1] ?? 0) + 3}
        rx={10}
        ry={5}
        fill={silhouette ? '#050505' : C.shoe}
      />
    </g>
  );
}

export type BoxerView = 'front' | 'back' | 'side';

/**
 * A boxer in an orthodox guard, feet at (0, 0), about 205 units tall. `front`: facing the
 * camera, turned a little; `back`: from behind (the arms are hidden by the body); `side`:
 * strict profile facing left (the far arm is hidden). `jab` animates the lead arm.
 */
export function Boxer({
  view,
  jab = false,
  silhouette = false,
  x,
  y,
  scale = 1,
}: {
  view: BoxerView;
  jab?: boolean;
  silhouette?: boolean;
  x: number;
  y: number;
  scale?: number;
}) {
  const s = silhouette;
  const top = s ? '#050505' : C.top;
  const shorts = s ? '#050505' : C.shorts;
  const skin = s ? '#050505' : C.skin;
  const hair = s ? '#050505' : C.hair;
  const wrap = (children: ReactNode) => (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>{children}</g>
  );

  if (view === 'side') {
    const guard = (
      <Arm
        shoulder={[-2, -156]}
        elbow={[-6, -130]}
        glove={[-22, -170]}
        colour={C.lead}
        silhouette={s}
      />
    );
    return wrap(
      <>
        {/* Far (lead) arm first: behind the body unless it punches */}
        {jab ? (
          <>
            <g className="guide-anim-arm-guard">{guard}</g>
            <g className="guide-anim-arm-jab">
              <Arm
                shoulder={[-2, -157]}
                elbow={[-30, -161]}
                glove={[-56, -163]}
                colour={C.lead}
                silhouette={s}
              />
            </g>
          </>
        ) : null}
        <Leg hip={[6, -94]} knee={[16, -50]} foot={[30, -6]} silhouette={s} />
        <Leg hip={[-4, -94]} knee={[-14, -50]} foot={[-26, -6]} silhouette={s} />
        <path d="M-15 -117 L15 -117 L19 -76 L-18 -76 Z" fill={shorts} />
        {!s && <rect x={-15} y={-120} width={30} height={5} rx={2} fill={C.band} />}
        <path
          d="M-12 -163 C-17 -142 -15 -126 -13 -116 L14 -116 C17 -128 17 -146 12 -163 C4 -167 -6 -167 -12 -163 Z"
          fill={top}
        />
        <rect x={-5} y={-176} width={10} height={14} fill={s ? '#050505' : C.skinShade} />
        <ellipse cx={-2} cy={-188} rx={12} ry={15} fill={skin} />
        <path d="M-13 -190 L-18 -184 L-12 -182 Z" fill={skin} />
        <path d="M-12 -194 C-10 -208 16 -208 12 -184 C9 -192 -2 -197 -12 -194 Z" fill={hair} />
        {!s && <circle cx={-8} cy={-190} r={1.5} fill={C.hair} />}
        {/* Near (rear) arm, in guard at the chin */}
        <Arm
          shoulder={[4, -156]}
          elbow={[10, -128]}
          glove={[-10, -166]}
          colour={C.rear}
          silhouette={s}
        />
      </>,
    );
  }

  const back = view === 'back';
  const leadGuard = (
    <Arm
      shoulder={[21, -157]}
      elbow={[31, -130]}
      glove={[14, -168]}
      colour={C.lead}
      silhouette={s}
    />
  );
  return wrap(
    <>
      <Leg hip={[-8, -94]} knee={[-17, -50]} foot={[-24, -6]} silhouette={s} />
      <Leg hip={[8, -94]} knee={[17, -50]} foot={[22, -6]} silhouette={s} />
      <path d="M-20 -117 L20 -117 L25 -76 L4 -74 L0 -86 L-4 -74 L-25 -76 Z" fill={shorts} />
      {!s && <rect x={-20} y={-120} width={40} height={6} rx={2} fill={C.band} />}
      <path
        d="M-22 -163 C-27 -142 -23 -126 -19 -116 L19 -116 C23 -126 27 -142 22 -163 C10 -169 -10 -169 -22 -163 Z"
        fill={top}
      />
      {!s && !back && (
        <path d="M-9 -166 Q0 -154 9 -166" stroke={C.topShade} strokeWidth={2} fill="none" />
      )}
      <rect x={-5} y={-177} width={10} height={14} fill={s ? '#050505' : C.skinShade} />
      {back ? (
        <>
          <ellipse cx={0} cy={-189} rx={13} ry={15} fill={hair} />
          {/* From behind only the upper arms show: forearms and gloves are in front of the body */}
          <path
            d="M-21 -157 L-31 -131 L-22 -122"
            stroke={skin}
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M21 -157 L31 -131 L22 -122"
            stroke={skin}
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      ) : (
        <>
          <ellipse cx={0} cy={-189} rx={13} ry={15} fill={skin} />
          <path d="M-13 -192 C-14 -208 14 -208 13 -192 C8 -199 -8 -199 -13 -192 Z" fill={hair} />
          {!s && (
            <>
              <circle cx={-5} cy={-189} r={1.5} fill={C.hair} />
              <circle cx={5} cy={-189} r={1.5} fill={C.hair} />
              <path
                d="M-4 -180 Q0 -178 4 -180"
                stroke={C.skinShade}
                strokeWidth={1.5}
                fill="none"
              />
            </>
          )}
          <Arm
            shoulder={[-21, -157]}
            elbow={[-31, -130]}
            glove={[-14, -167]}
            colour={C.rear}
            silhouette={s}
          />
          {jab ? (
            <>
              <g className="guide-anim-arm-guard">{leadGuard}</g>
              <g className="guide-anim-arm-jab">
                <Arm
                  shoulder={[21, -157]}
                  elbow={[44, -160]}
                  glove={[68, -164]}
                  colour={C.lead}
                  silhouette={s}
                />
              </g>
            </>
          ) : (
            leadGuard
          )}
        </>
      )}
    </>,
  );
}

function Verdict({ x, y, ok }: { x: number; y: number; ok: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={12} fill={ok ? C.good : C.bad} />
      {ok ? (
        <path
          d="M-5.5 0 l3.8 3.8 L5.5 -4.5"
          stroke="#fff"
          strokeWidth={2.4}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M-4.5 -4.5 L4.5 4.5 M4.5 -4.5 L-4.5 4.5"
          stroke="#fff"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/** A phone screen (landscape) with whatever is drawn inside it clipped to the screen. */
function Screen({
  id,
  x,
  y,
  w,
  h,
  ok,
  children,
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  ok: boolean;
  children: ReactNode;
}) {
  return (
    <g>
      <rect
        x={x - 6}
        y={y - 6}
        width={w + 12}
        height={h + 12}
        rx={12}
        fill="#050505"
        stroke={ok ? C.good : C.line}
        strokeWidth={2}
      />
      <clipPath id={id}>
        <rect x={x} y={y} width={w} height={h} rx={6} />
      </clipPath>
      <rect x={x} y={y} width={w} height={h} rx={6} fill={C.screen} />
      <g clipPath={`url(#${id})`}>{children}</g>
    </g>
  );
}

/** Top-down mini map: where the phone stands around the boxer (who faces up). */
function MiniMap({ x, y, phoneAngle }: { x: number; y: number; phoneAngle: number }) {
  // phoneAngle: degrees clockwise from straight ahead (0 = in front, 180 = behind).
  const r = 26;
  const a = ((phoneAngle - 90) * Math.PI) / 180;
  const px = x + r * Math.cos(a);
  const py = y + r * Math.sin(a);
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="none" stroke={C.line} strokeDasharray="2 3" />
      {/* The phone's view, a narrow wedge onto the boxer */}
      <path
        d={`M${px} ${py} L${x + 9 * Math.cos(a + Math.PI / 2)} ${y + 9 * Math.sin(a + Math.PI / 2)} L${x - 9 * Math.cos(a + Math.PI / 2)} ${y - 9 * Math.sin(a + Math.PI / 2)} Z`}
        fill={C.lead}
        opacity={0.35}
      />
      {/* The boxer from above, facing up: shoulders, head, both gloves in front */}
      <ellipse cx={x} cy={y + 1} rx={12} ry={5.5} fill={C.top} />
      <circle cx={x - 5} cy={y - 8} r={3.2} fill={C.lead} />
      <circle cx={x + 5} cy={y - 7} r={3.2} fill={C.rear} />
      <circle cx={x} cy={y} r={4.8} fill={C.hair} />
      <rect
        x={px - 4}
        y={py - 6}
        width={8}
        height={12}
        rx={2}
        fill={C.ink}
        transform={`rotate(${phoneAngle} ${px} ${py})`}
      />
    </g>
  );
}

/** Step 1: what the phone sees from three places. Only the first shows both arms. */
export function PositionArt() {
  const { t } = useI18n();
  const a = t.guide.art;
  const panels = [
    {
      id: 'pos-front',
      view: 'front' as const,
      ok: true,
      angle: -30,
      title: a.goodView,
      note: a.goodNote,
    },
    {
      id: 'pos-back',
      view: 'back' as const,
      ok: false,
      angle: 180,
      title: a.behindView,
      note: a.behindNote,
    },
    {
      id: 'pos-side',
      view: 'side' as const,
      ok: false,
      angle: 90,
      title: a.sideView,
      note: a.sideNote,
    },
  ];
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      {panels.map((p, i) => {
        const x = 14 + i * 156;
        return (
          <g key={p.id}>
            <Screen id={p.id} x={x} y={14} w={140} h={176} ok={p.ok}>
              <rect x={x} y={150} width={140} height={40} fill="#1b1b19" />
              <Boxer view={p.view} jab={p.ok} x={x + 70} y={226} scale={0.92} />
            </Screen>
            <Verdict x={x + 128} y={26} ok={p.ok} />
            <MiniMap x={x + 70} y={226} phoneAngle={p.angle} />
            <text x={x + 70} y={274} textAnchor="middle" className="guide-svg__title">
              {p.title}
            </text>
            <text
              x={x + 70}
              y={291}
              textAnchor="middle"
              className={`guide-svg__label guide-svg__label--${p.ok ? 'good' : 'bad'}`}
            >
              {p.note}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Step 2: from the side, the phone at chest height on a tripod, 2–3 m away. */
export function HeightArt() {
  const { t } = useI18n();
  const a = t.guide.art;
  const floor = 272;
  const scale = 1.08;
  const chest = floor - 150 * scale;
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      <rect x={0} y={floor} width={480} height={28} fill="#161614" />
      <line x1={0} y1={floor} x2={480} y2={floor} stroke={C.line} strokeWidth={1.5} />

      {/* View cone: head to knees */}
      <path
        className="guide-anim-pulse"
        d={`M104 ${chest} L372 ${floor - 222} L372 ${floor - 40} Z`}
        fill={C.lead}
        opacity={0.13}
      />
      <line
        x1={104}
        y1={chest}
        x2={372}
        y2={chest}
        stroke={C.lead}
        strokeWidth={1.5}
        strokeDasharray="5 4"
      />

      {/* Tripod and phone */}
      <g stroke={C.muted} strokeWidth={3} strokeLinecap="round">
        <line x1={96} y1={chest + 14} x2={96} y2={chest + 70} />
        <line x1={96} y1={chest + 70} x2={72} y2={floor} />
        <line x1={96} y1={chest + 70} x2={120} y2={floor} />
        <line x1={96} y1={chest + 70} x2={96} y2={floor} />
      </g>
      <rect
        x={88}
        y={chest - 14}
        width={16}
        height={28}
        rx={3}
        fill="#050505"
        stroke={C.ink}
        strokeWidth={2}
      />
      <circle cx={100} cy={chest} r={2.2} fill={C.lead} />

      {/* Height bracket */}
      <line x1={50} y1={chest} x2={50} y2={floor} stroke={C.muted} />
      <line x1={44} y1={chest} x2={56} y2={chest} stroke={C.muted} />
      <text
        x={38}
        y={(chest + floor) / 2}
        textAnchor="middle"
        className="guide-svg__label"
        transform={`rotate(-90 38 ${(chest + floor) / 2})`}
      >
        {a.height}
      </text>

      {/* Distance */}
      <line x1={104} y1={floor + 14} x2={330} y2={floor + 14} stroke={C.muted} />
      <path d={`M104 ${floor + 14} l7 -4 v8 Z M330 ${floor + 14} l-7 -4 v8 Z`} fill={C.muted} />
      <rect x={190} y={floor + 5} width={56} height={18} rx={9} fill="#161614" />
      <text x={218} y={floor + 18} textAnchor="middle" className="guide-svg__chip">
        {a.distance}
      </text>

      <Boxer view="side" jab x={360} y={floor} scale={scale} />
      <text x={380} y={chest + 4} className="guide-svg__label">
        ← {a.chest}
      </text>
    </svg>
  );
}

/** Step 3: the picture on the phone. Left: everything in; right: too close. */
export function FramingArt() {
  const { t } = useI18n();
  const a = t.guide.art;
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      <Screen id="frame-good" x={16} y={24} w={250} h={170} ok>
        <rect x={16} y={160} width={250} height={34} fill="#1b1b19" />
        <rect
          x={84}
          y={36}
          width={124}
          height={150}
          rx={4}
          fill="none"
          stroke={C.good}
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <Boxer view="front" jab x={134} y={246} scale={0.95} />
      </Screen>
      <Verdict x={256} y={34} ok />
      <text x={141} y={226} textAnchor="middle" className="guide-svg__title">
        {a.framingGood}
      </text>
      <text x={141} y={244} textAnchor="middle" className="guide-svg__label guide-svg__label--good">
        {a.framingGoodNote}
      </text>

      <Screen id="frame-bad" x={300} y={60} w={164} h={110} ok={false}>
        <Boxer view="front" x={382} y={380} scale={1.9} />
      </Screen>
      <Verdict x={454} y={70} ok={false} />
      <text x={382} y={200} textAnchor="middle" className="guide-svg__title">
        {a.framingBad}
      </text>
      <text x={382} y={218} textAnchor="middle" className="guide-svg__label guide-svg__label--bad">
        {a.framingBadNote}
      </text>
    </svg>
  );
}

/** Step 4: light from the front vs a window behind, then the two camera settings. */
export function LightArt() {
  const { t } = useI18n();
  const a = t.guide.art;
  return (
    <svg viewBox="0 0 480 300" className="guide-svg">
      {/* Good: the light is behind the phone, on the boxer */}
      <Screen id="light-good" x={16} y={16} w={210} h={170} ok>
        <rect x={16} y={150} width={210} height={36} fill="#1f1e1b" />
        <g className="guide-anim-glow">
          <path d="M16 16 L226 16 L226 186 L16 186 Z" fill={C.light} opacity={0.07} />
        </g>
        <Boxer view="front" x={121} y={226} scale={0.9} />
      </Screen>
      <Verdict x={216} y={26} ok />
      <text x={121} y={210} textAnchor="middle" className="guide-svg__title">
        {a.lightGood}
      </text>
      <text x={121} y={228} textAnchor="middle" className="guide-svg__label guide-svg__label--good">
        {a.lightGoodNote}
      </text>

      {/* Bad: a bright window behind turns the boxer into a black shape */}
      <Screen id="light-bad" x={254} y={16} w={210} h={170} ok={false}>
        <rect x={254} y={16} width={210} height={170} fill="#3a3a36" />
        <rect
          x={300}
          y={28}
          width={118}
          height={112}
          rx={3}
          fill="#fbfaf5"
          className="guide-anim-glow"
        />
        <line x1={359} y1={28} x2={359} y2={140} stroke="#cfcdc4" strokeWidth={3} />
        <line x1={300} y1={84} x2={418} y2={84} stroke="#cfcdc4" strokeWidth={3} />
        <Boxer view="front" silhouette x={359} y={226} scale={0.9} />
      </Screen>
      <Verdict x={454} y={26} ok={false} />
      <text x={359} y={210} textAnchor="middle" className="guide-svg__title">
        {a.lightBad}
      </text>
      <text x={359} y={228} textAnchor="middle" className="guide-svg__label guide-svg__label--bad">
        {a.lightBadNote}
      </text>

      {/* Camera settings */}
      <g transform="translate(108 252)">
        <rect width={110} height={32} rx={16} fill="#222220" stroke={C.line} />
        <text x={55} y={21} textAnchor="middle" className="guide-svg__chip">
          {a.fps}
        </text>
      </g>
      <g transform="translate(232 252)">
        <rect width={140} height={32} rx={16} fill="#222220" stroke={C.line} />
        <g className="guide-anim-rotate" transform="translate(24 16)">
          <rect
            x={-11}
            y={-7}
            width={22}
            height={14}
            rx={2.5}
            fill="none"
            stroke={C.ink}
            strokeWidth={1.8}
          />
        </g>
        <text x={84} y={21} textAnchor="middle" className="guide-svg__chip">
          {a.landscape}
        </text>
      </g>
    </svg>
  );
}
