/**
 * The BoxVision Test on screen: skill bars, the skill radar, the level badge and the result
 * card shown in the report after a test. Shared by Today, Progress and the report.
 */
import { LEVELS, nextLevel, SKILLS, type Assessment, type Skill } from '../core/assessment';
import { useI18n } from '../i18n/context';
import type { Messages } from '../i18n/en';
import { formatSpeed } from './format';
import { Icon } from './Icon';

/** What a score was measured from, in words ("1.3 guard drops a minute"). */
function rawText(a: Assessment, skill: Skill, t: Messages, locale: string): string | null {
  const raw = a.raw;
  const w = t.skills.raw;
  switch (skill) {
    case 'guard':
      return w.guard(formatSpeed(raw.dropsPerMin, locale));
    case 'speed':
      return raw.speed === null
        ? null
        : w.speed(`${formatSpeed(raw.speed, locale)} ${t.units.mps}`);
    case 'return':
      return raw.returnMs === null ? null : w.return(raw.returnMs);
    case 'combos':
      return raw.comboAccuracy !== null
        ? w.combosCoach(Math.round(raw.comboAccuracy * 100))
        : w.combosShare(Math.round(raw.comboShare * 100));
    case 'pace':
      return w.pace(raw.pace);
  }
}

/** Five horizontal bars, one per skill, with what each was measured from. */
export function SkillBars({
  assessment,
  previous,
  highlight,
}: {
  assessment: Assessment;
  previous?: Assessment | null;
  highlight?: Skill | null;
}) {
  const { t, locale } = useI18n();
  return (
    <ul className="skill-bars">
      {SKILLS.map((s) => {
        const v = assessment.scores[s];
        const before = previous?.scores[s] ?? null;
        const delta = v !== null && before !== null ? v - before : null;
        const raw = rawText(assessment, s, t, locale);
        return (
          <li key={s} className={`skill-bar${highlight === s ? ' skill-bar--focus' : ''}`}>
            <div className="skill-bar__head">
              <span className="skill-bar__name">{t.skills.names[s]}</span>
              <span className="skill-bar__value">
                {v ?? '—'}
                {delta !== null && delta !== 0 && (
                  <span
                    className={`skill-bar__delta skill-bar__delta--${delta > 0 ? 'up' : 'down'}`}
                  >
                    {delta > 0 ? `+${delta}` : `−${-delta}`}
                  </span>
                )}
              </span>
            </div>
            <div
              className="skill-bar__track"
              role="meter"
              aria-label={t.skills.names[s]}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={v ?? 0}
            >
              <span className="skill-bar__fill" style={{ width: `${v ?? 0}%` }} />
            </div>
            <span className="skill-bar__raw">{v === null ? t.skills.notMeasured : raw}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Wide enough for the longest skill names beside the pentagon in every language. */
const RADAR_W = 360;
const RADAR_H = 250;
const CX = RADAR_W / 2;
const CY = 128;
const RADIUS = 82;

function point(i: number, value: number): [number, number] {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length;
  const r = (RADIUS * value) / 100;
  return [CX + r * Math.cos(angle), CY + r * Math.sin(angle)];
}

/** Long skill names ("Темп и выносливость") go on two lines so they fit beside the pentagon. */
function wrapLabel(name: string): string[] {
  const words = name.split(' ');
  if (name.length <= 12 || words.length < 2) return [name];
  let best = 1;
  let bestDiff = Infinity;
  for (let k = 1; k < words.length; k++) {
    const diff = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = k;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

const polygon = (a: Assessment): string =>
  SKILLS.map((s, i) => point(i, a.scores[s] ?? 0).join(',')).join(' ');

/** The five skills as a pentagon: the last test filled, an earlier one as an outline. */
export function SkillRadar({
  latest,
  compare,
}: {
  latest: Assessment;
  compare: Assessment | null;
}) {
  const { t } = useI18n();
  return (
    <svg
      className="skill-radar"
      viewBox={`0 0 ${RADAR_W} ${RADAR_H}`}
      role="img"
      aria-label={SKILLS.map((s) => `${t.skills.names[s]} ${latest.scores[s] ?? '—'}`).join(', ')}
    >
      {[25, 50, 75, 100].map((ring) => (
        <polygon
          key={ring}
          className="skill-radar__ring"
          points={SKILLS.map((_, i) => point(i, ring).join(',')).join(' ')}
        />
      ))}
      {SKILLS.map((s, i) => {
        const [x, y] = point(i, 100);
        const [lx, ly] = point(i, 120);
        return (
          <g key={s}>
            <line className="skill-radar__axis" x1={CX} y1={CY} x2={x} y2={y} />
            <text
              className="skill-radar__label"
              x={lx}
              y={ly}
              textAnchor={Math.abs(lx - CX) < 4 ? 'middle' : lx > CX ? 'start' : 'end'}
              dominantBaseline="middle"
            >
              {wrapLabel(t.skills.names[s]).map((line, n, all) => (
                <tspan key={n} x={lx} dy={n === 0 ? `${-(all.length - 1) * 0.6}em` : '1.2em'}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
      {compare && <polygon className="skill-radar__before" points={polygon(compare)} />}
      <polygon className="skill-radar__now" points={polygon(latest)} />
      {SKILLS.map((s, i) => {
        const [x, y] = point(i, latest.scores[s] ?? 0);
        return <circle key={s} className="skill-radar__dot" cx={x} cy={y} r={3} />;
      })}
    </svg>
  );
}

/** The level and overall score, with the points to the next level. */
export function LevelBadge({
  assessment,
  previous,
}: {
  assessment: Assessment;
  previous: Assessment | null;
}) {
  const { t } = useI18n();
  const next = nextLevel(assessment.overall);
  const step = LEVELS.indexOf(assessment.level);
  return (
    <div className="level">
      <div className="level__score">
        <span className="level__number">{assessment.overall}</span>
        <span className="level__of">/100</span>
      </div>
      <div className="level__text">
        <span className="level__label">{t.today.level}</span>
        <span className="level__name">{t.levels[assessment.level]}</span>
        <span className="level__steps" aria-hidden="true">
          {LEVELS.map((l, i) => (
            <span key={l} className={`level__step${i <= step ? ' level__step--on' : ''}`} />
          ))}
        </span>
        <span className="level__note">
          {next ? t.today.toNext(next.points, t.levels[next.level]) : t.today.topLevel}
          {previous && ` · ${t.today.sinceLast(assessment.overall - previous.overall)}`}
        </span>
      </div>
    </div>
  );
}

/** What the report shows after the test. */
export type TestOutcome =
  | { kind: 'done'; assessment: Assessment; previous: Assessment | null; saved: boolean }
  | { kind: 'incomplete' };

export function TestResultCard({
  outcome,
  onOpenProgress,
}: {
  outcome: TestOutcome;
  onOpenProgress: () => void;
}) {
  const { t } = useI18n();
  if (outcome.kind === 'incomplete') {
    return (
      <section className="card test-result test-result--incomplete" role="status">
        <h2 className="card__title">{t.testResult.title}</h2>
        <p className="test-result__note">
          <Icon name="alert" size={16} />
          {t.testResult.incomplete}
        </p>
      </section>
    );
  }
  const { assessment, previous, saved } = outcome;
  return (
    <section className="card test-result" aria-labelledby="test-result-title">
      <div className="test-result__head">
        <h2 id="test-result-title" className="card__title">
          {t.testResult.title}
        </h2>
        <span className="test-result__note">{saved ? t.testResult.saved : t.testResult.demo}</span>
      </div>
      <div className="test-result__body">
        <div>
          <LevelBadge assessment={assessment} previous={previous} />
          <SkillRadar latest={assessment} compare={previous} />
        </div>
        <SkillBars assessment={assessment} previous={previous} />
      </div>
      {saved && (
        <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenProgress}>
          <Icon name="chart" size={16} />
          {t.testResult.open}
        </button>
      )}
    </section>
  );
}
