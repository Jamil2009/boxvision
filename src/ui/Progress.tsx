import { LEVEL_FLOOR, LEVELS, SKILLS, type Assessment } from '../core/assessment';
import { useI18n } from '../i18n/context';
import { Icon } from './Icon';
import { LevelBadge, SkillBars, SkillRadar } from './skills';
import { useFocusOnMount } from './useFocusOnMount';

interface ProgressProps {
  /** Test results, newest first. */
  assessments: readonly Assessment[];
  onTakeTest: () => void;
  onDelete: (id: string) => void;
  onOpenLab: () => void;
}

const W = 640;
const H = 200;
const PAD = { left: 34, right: 96, top: 12, bottom: 24 };

/** Overall score test by test, with the level floors as faint lines. */
function ScoreChart({ tests }: { tests: readonly Assessment[] }) {
  const { t, locale } = useI18n();
  const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const x = (i: number): number =>
    PAD.left + (tests.length === 1 ? 0.5 : i / (tests.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number): number => PAD.top + (1 - v / 100) * (H - PAD.top - PAD.bottom);
  const line = tests.map((a, i) => `${i ? 'L' : 'M'}${x(i)},${y(a.overall)}`).join(' ');
  return (
    <svg
      className="score-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={tests.map((a) => `${fmt.format(new Date(a.takenAt))}: ${a.overall}`).join(', ')}
    >
      {LEVELS.slice(1).map((l) => (
        <g key={l}>
          <line
            className="score-chart__floor"
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(LEVEL_FLOOR[l])}
            y2={y(LEVEL_FLOOR[l])}
          />
          <text
            className="score-chart__level"
            x={W - PAD.right + 8}
            y={y(LEVEL_FLOOR[l])}
            dominantBaseline="middle"
          >
            {t.levels[l]}
          </text>
        </g>
      ))}
      {[0, 50, 100].map((v) => (
        <text
          key={v}
          className="score-chart__tick"
          x={PAD.left - 8}
          y={y(v)}
          textAnchor="end"
          dominantBaseline="middle"
        >
          {v}
        </text>
      ))}
      <path className="score-chart__line" d={line} />
      {tests.map((a, i) => (
        <g key={a.id}>
          <circle className="score-chart__dot" cx={x(i)} cy={y(a.overall)} r={4} />
          {(i === 0 || i === tests.length - 1 || tests.length <= 8) && (
            <text className="score-chart__tick" x={x(i)} y={H - 6} textAnchor="middle">
              {fmt.format(new Date(a.takenAt))}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/** Test results over time: the skills now against the first test, the score, every test. */
export function Progress({ assessments, onTakeTest, onDelete, onOpenLab }: ProgressProps) {
  const { t, locale } = useI18n();
  const p = t.progress;
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const latest = assessments[0] ?? null;
  const first = assessments.length > 1 ? (assessments[assessments.length - 1] ?? null) : null;
  const oldestFirst = [...assessments].reverse();
  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

  return (
    <article className="report" aria-labelledby="progress-title">
      <header className="report__head">
        <div>
          <h1 id="progress-title" className="report__title" ref={titleRef} tabIndex={-1}>
            {p.title}
          </h1>
          <p className="report__meta">{p.subtitle}</p>
        </div>
        <div className="report__actions">
          <button type="button" className="btn btn--primary btn--sm" onClick={onTakeTest}>
            <Icon name="camera" size={16} />
            {latest ? t.today.retake : t.today.takeTest}
          </button>
        </div>
      </header>

      {!latest ? (
        <section className="card history-empty">
          <Icon name="chart" size={28} />
          <p>{p.empty}</p>
        </section>
      ) : (
        <>
          <div className="today-grid">
            <section className="card" aria-labelledby="progress-skills">
              <h2 id="progress-skills" className="card__title">
                {p.skillsTitle}
              </h2>
              <LevelBadge assessment={latest} previous={assessments[1] ?? null} />
              <SkillRadar latest={latest} compare={first} />
              <p className="radar-legend">
                <span className="radar-legend__now">{p.latest}</span>
                {first && <span className="radar-legend__before">{p.first}</span>}
              </p>
            </section>
            <section className="card">
              <h2 className="card__title">{p.latest}</h2>
              <SkillBars assessment={latest} previous={assessments[1] ?? null} />
            </section>
          </div>

          <section className="card">
            <h2 className="card__title">{p.overTime}</h2>
            {assessments.length > 1 ? (
              <ScoreChart tests={oldestFirst} />
            ) : (
              <p className="panel__hint">{p.needTwo}</p>
            )}
          </section>

          <section className="card card--flush">
            <h2 className="card__title" style={{ padding: 'var(--space-5) var(--space-5) 0' }}>
              {p.tests}
            </h2>
            <div className="table-scroll">
              <table className="table tests-table">
                <thead>
                  <tr>
                    <th scope="col">{p.date}</th>
                    <th scope="col">{p.overall}</th>
                    <th scope="col">{p.level}</th>
                    {SKILLS.map((s) => (
                      <th key={s} scope="col">
                        {t.skills.names[s]}
                      </th>
                    ))}
                    <th scope="col">
                      <span className="visually-hidden">{p.delete}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {assessments.map((a) => (
                    <tr key={a.id}>
                      <td>{dateFmt.format(new Date(a.takenAt))}</td>
                      <td className="tests-table__score">{a.overall}</td>
                      <td>{t.levels[a.level]}</td>
                      {SKILLS.map((s) => (
                        <td key={s}>{a.scores[s] ?? '—'}</td>
                      ))}
                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`${p.delete}: ${dateFmt.format(new Date(a.takenAt))}`}
                          onClick={() => {
                            if (window.confirm(p.confirmDelete)) onDelete(a.id);
                          }}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="card lab-card">
        <div>
          <h2 className="card__title">{p.lab}</h2>
          <p className="card__subtitle">{p.labAbout}</p>
        </div>
        <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenLab}>
          <Icon name="tag" size={16} />
          {p.openLab}
        </button>
      </section>
    </article>
  );
}
