import { useFocusOnMount } from './useFocusOnMount';
import { dec } from '../i18n/number';
import { useMemo, useState, type ReactNode } from 'react';
import type { RoundResult, VideoIdentity } from '../app/controller';
import { findLabels } from '../app/labelStore';
import type { HistoryEntry } from '../core/history';
import { metTarget, type Program } from '../core/programs';
import { summarizeWorkout } from '../core/workout';
import { comboStats, findCombos, roleOfNumber } from '../core/combos';
import { summarizeDrill, type CalloutResult } from '../core/drill';
import { evaluate, KINDS_ORDER } from '../core/evaluation';
import { punchesToCsv, sessionToJson } from '../core/exportData';
import { KINDS, MIN_PUNCHES_FOR_FATIGUE, ROLES, summarize } from '../core/summary';
import { useI18n } from '../i18n/context';
import { Rich } from '../i18n/I18nProvider';
import { RateChart, SpeedChart } from './charts';
import { StatTile } from './controls';
import { download } from './download';
import { formatClock, formatSpeed } from './format';
import { Icon } from './Icon';
import { ShareDialog } from './ShareDialog';
import { CoachNotesCard } from './CoachNotesCard';
import { coachNotes } from '../core/coachNotes';
import type { CardData } from './shareCard';
import { TestResultCard, type TestOutcome } from './skills';

const stamp = (d: Date): string => {
  const p = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};

/** Punch numbers as chips in hand colours: the shared language of boxing coaches. */
export function ComboCode({ code }: { code: string }) {
  return (
    <span className="combo-code" aria-label={code}>
      {code.split('-').map((n, i) => (
        <span key={i} className={`combo-code__num combo-code__num--${roleOfNumber(Number(n))}`}>
          {n}
        </span>
      ))}
    </span>
  );
}

/** A finished workout: its program, every round, and each round's pace target. */
export interface WorkoutRecord {
  program: Program;
  results: readonly RoundResult[];
  targets: readonly (number | null)[];
}

interface ReportProps {
  result: RoundResult;
  /** The workout this round closed, or null for a single round. */
  workout: WorkoutRecord | null;
  /** The BoxVision Test this workout was, scored (or not finished); null for training. */
  test?: TestOutcome | null;
  onOpenProgress?: () => void;
  /** The course lesson this round was, checked; shown first. */
  lesson?: ReactNode;
  /** The previous saved round from the same source, for a "vs last time" line. */
  previous: HistoryEntry | null;
  /** Saved rounds, newest first: the coach compares this round with them. */
  history: readonly HistoryEntry[];
  onNewRound: () => void;
  /** Opens the video review; null when this round has nothing to replay. */
  onReview: (() => void) | null;
  /** Opens the labeller for the analysed video. */
  onLabel: () => void;
}

export function Report({
  result,
  workout,
  test = null,
  onOpenProgress,
  lesson = null,
  previous,
  history,
  onNewRound,
  onReview,
  onLabel,
}: ReportProps) {
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const { t, locale } = useI18n();
  const r = t.report;
  const summary = useMemo(
    () => summarize(result.punches, result.drops, result.durationMs),
    [result],
  );
  const combos = useMemo(() => comboStats(findCombos(result.punches)), [result]);
  const perMinute = Math.round(summary.perMinute);
  const fatigue = summary.fatigue;
  const fileBase = `boxvision_${stamp(result.startedAt)}`;
  const [sharing, setSharing] = useState(false);

  // The coach's notes: this round against its own numbers and the athlete's earlier rounds.
  const notes = useMemo(() => {
    const started = result.startedAt.getTime();
    const earlier =
      result.source === 'demo'
        ? []
        : history.filter((e) => e.source === result.source && Date.parse(e.startedAt) < started);
    return coachNotes({
      durationMs: result.durationMs,
      punches: result.punches,
      drops: result.drops,
      drill: result.drill ? summarizeDrill(result.drill) : null,
      history: earlier,
      workoutPaceChange: workout ? summarizeWorkout(workout.results).paceChange : null,
    });
  }, [result, history, workout]);

  /** The round card: this round, or the whole workout when it closed one. */
  const card = useMemo((): CardData => {
    const w = workout ? summarizeWorkout(workout.results) : null;
    const rounds = workout?.results ?? [result];
    const peak = Math.max(0, ...rounds.flatMap((x) => x.punches.map((p) => p.peakSpeed)));
    const drops = rounds.reduce((n, x) => n + x.drops.length, 0);
    const total = w ? w.total : summary.total;
    const duration = w ? w.durationMs : result.durationMs;
    const pace = Math.round(w ? w.perMinute : summary.perMinute);
    const title = workout
      ? workout.program.id === 'custom'
        ? t.workout.reportTitle(workout.results.length)
        : t.programs.names[workout.program.id]
      : r.title;
    const top = combos.top[0];
    return {
      title,
      date: result.startedAt.toLocaleDateString(locale, { dateStyle: 'long' }),
      total: String(total),
      totalLabel: t.share.punches(total),
      stats: [
        { label: t.panel.perMinute, value: String(pace) },
        peak > 0
          ? { label: r.peakSpeed, value: formatSpeed(peak, locale), unit: t.units.mps }
          : { label: r.peakSpeed, value: '—' },
        { label: r.guardDrops, value: String(drops) },
        { label: t.history.duration, value: formatClock(duration) },
      ],
      extra: w
        ? t.share.workoutLine(
            workout?.results.length ?? 1,
            w.paceChange === null ? null : Math.round(w.paceChange * 100),
          )
        : top
          ? t.share.favourite(top.code)
          : null,
      slogan: t.home.headline.replaceAll('\n', ' '),
      footer: t.share.footer,
    };
  }, [workout, result, summary, combos, locale, t, r]);
  const sensitivityLabel = t.settings[result.settings.sensitivity];

  const exportCsv = (): void => {
    download(`${fileBase}.csv`, punchesToCsv(result.punches), 'text/csv');
  };
  const exportJson = (): void => {
    download(
      `${fileBase}.json`,
      sessionToJson({
        createdAt: result.startedAt.toISOString(),
        source: result.source,
        settings: { ...result.settings },
        summary,
        punches: result.punches,
        guardDrops: result.drops,
      }),
      'application/json',
    );
  };

  return (
    <article className="report" aria-labelledby="report-title">
      <header className="report__head">
        <div>
          <h1 id="report-title" className="report__title" ref={titleRef} tabIndex={-1}>
            {workout
              ? workout.program.id === 'custom'
                ? t.workout.reportTitle(workout.results.length)
                : `${t.programs.names[workout.program.id]} · ${t.workout.roundsOf(
                    workout.results.length,
                    workout.program.rounds.length,
                  )}`
              : r.title}
          </h1>
          <p className="report__meta">
            {result.startedAt.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
            {formatClock(result.durationMs)} · {t.source[`${result.source}Long`]} ·{' '}
            {t.settings[result.settings.stance]}
            {result.droppedFrames > 0 && ` · ${r.skipped(result.droppedFrames)}`}
          </p>
        </div>
        <div className="report__actions">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={exportCsv}
            disabled={result.punches.length === 0}
          >
            <Icon name="download" size={16} />
            CSV
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={exportJson}>
            <Icon name="download" size={16} />
            JSON
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => {
              setSharing(true);
            }}
          >
            <Icon name="upload" size={16} />
            {t.share.open}
          </button>
          {onReview && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={onReview}>
              <Icon name="play" size={16} />
              {t.review.open}
            </button>
          )}
          <button type="button" className="btn btn--primary btn--sm" onClick={onNewRound}>
            <Icon name="refresh" size={16} />
            {r.newRound}
          </button>
        </div>
      </header>

      {lesson}
      {test && (
        <TestResultCard
          outcome={test}
          onOpenProgress={() => {
            onOpenProgress?.();
          }}
        />
      )}

      <section className="card overview" aria-label={r.overview}>
        <div>
          <div className="hero__value">{summary.total}</div>
          <p className="hero__label">{r.heroLabel(summary.total, perMinute)}</p>
          {previous && previous.perMinute > 0 && summary.total > 0 && (
            <VersusLast perMinute={summary.perMinute} previous={previous} />
          )}
        </div>
        <div className="tiles">
          <StatTile
            label={r.peakSpeed}
            value={formatSpeed(summary.peakSpeed, locale)}
            unit={t.units.mps}
          />
          <StatTile
            label={r.meanSpeed}
            value={formatSpeed(summary.meanSpeed, locale)}
            unit={t.units.mps}
          />
          <StatTile
            label={r.guardDrops}
            value={summary.guardDrops}
            note={r.dropsByHand(summary.guardDropsByRole.lead, summary.guardDropsByRole.rear)}
          />
          <StatTile
            label={r.fatigue}
            value={
              fatigue ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Icon name={fatigue.change < 0 ? 'arrowDown' : 'arrowUp'} size={20} />
                  {Math.abs(Math.round(fatigue.change * 100))}%
                </span>
              ) : (
                '—'
              )
            }
            note={
              fatigue
                ? `${dec(fatigue.early, 1, locale)} → ${dec(fatigue.late, 1, locale)} ${t.units.mps}`
                : r.fatigueNeeds(MIN_PUNCHES_FOR_FATIGUE)
            }
          />
        </div>
      </section>

      <CoachNotesCard notes={notes} />

      {workout && <WorkoutCard record={workout} />}

      {result.video && (
        <AccuracyCard video={result.video} punches={result.punches} onLabel={onLabel} />
      )}

      {result.drill && <CoachCard results={result.drill} />}

      {summary.total > 0 && (
        <div className="chart-grid">
          <section className="card">
            <h2 className="card__title">{r.rateTitle}</h2>
            <p className="card__subtitle">{r.rateSubtitle(summary.bucketMs / 1000)}</p>
            <RateChart buckets={summary.buckets} />
          </section>
          <section className="card">
            <h2 className="card__title">{r.speedTitle}</h2>
            <p className="card__subtitle">{r.speedSubtitle}</p>
            <SpeedChart punches={result.punches} durationMs={result.durationMs} />
          </section>
        </div>
      )}

      <div className="chart-grid">
        <section className="card">
          <h2 className="card__title">{r.combosTitle}</h2>
          <p className="card__subtitle">{r.combosSubtitle}</p>
          {combos.total === 0 ? (
            <p className="card__empty">{r.combosEmpty}</p>
          ) : (
            <>
              <p className="combo-total">
                <strong>{r.combosCount(combos.total)}</strong>
                <span className="muted"> · {r.longest(combos.longest)}</span>
              </p>
              <ol className="combo-list">
                {combos.top.map((c) => (
                  <li key={c.code} className="combo-list__row">
                    <ComboCode code={c.code} />
                    <span className="combo-list__bar" aria-hidden="true">
                      <span
                        style={{ transform: `scaleX(${c.count / (combos.top[0]?.count ?? 1)})` }}
                      />
                    </span>
                    <span className="tabular combo-list__count">×{c.count}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          <p className="combo-legend">{r.combosLegend}</p>
        </section>

        <section className="card">
          <h2 className="card__title">{r.typesTitle}</h2>
          <p className="card__subtitle">{r.typesSubtitle}</p>
          <div className="table-scroll" style={{ marginTop: 16 }}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{r.hand}</th>
                  {KINDS.map((k) => (
                    <th key={k} scope="col">
                      {t.punch.kind(k)}
                    </th>
                  ))}
                  <th scope="col">{r.total}</th>
                </tr>
              </thead>
              <tbody>
                {ROLES.map((role) => (
                  <tr key={role}>
                    <td>
                      <span className="legend__item">
                        <span className={`swatch swatch--${role}`} aria-hidden="true" />
                        {t.punch.role(role)}
                      </span>
                    </td>
                    {KINDS.map((k) => (
                      <td key={k}>{summary.matrix[role][k]}</td>
                    ))}
                    <td>{summary.byRole[role]}</td>
                  </tr>
                ))}
                <tr className="table__total">
                  <td>{r.total}</td>
                  {KINDS.map((k) => (
                    <td key={k}>{summary.matrix.lead[k] + summary.matrix.rear[k]}</td>
                  ))}
                  <td>{summary.total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="card">
        <h2 className="card__title">{r.methodTitle}</h2>
        <div className="method method--columns" style={{ marginTop: 12 }}>
          <p>
            <Rich text={r.method.pose(result.settings.model)} />
          </p>
          <p>
            <Rich text={r.method.punch(sensitivityLabel.toLowerCase())} />
          </p>
          <p>
            <Rich text={r.method.type} />
          </p>
          <p>
            <Rich text={r.method.guard} />
          </p>
        </div>
      </section>
      {sharing && (
        <ShareDialog
          data={card}
          fileName={`${fileBase}.png`}
          onClose={() => {
            setSharing(false);
          }}
        />
      )}
    </article>
  );
}

function CoachCard({ results }: { results: readonly CalloutResult[] }) {
  const { t, locale } = useI18n();
  const r = t.report;
  const s = summarizeDrill(results);
  const sec = (ms: number | null) => (ms === null ? '—' : dec(ms / 1000, 2, locale));
  return (
    <section className="card">
      <h2 className="card__title">{r.coachTitle}</h2>
      <p className="card__subtitle">{r.coachSubtitle}</p>
      <div className="tiles tiles--3" style={{ marginTop: 16 }}>
        <StatTile
          label={r.accuracy}
          value={`${Math.round(s.accuracy * 100)}%`}
          note={`${s.hits} / ${s.called}`}
        />
        <StatTile label={r.reaction} value={sec(s.meanReactionMs)} unit={t.units.sec} />
        <StatTile label={r.best} value={sec(s.bestReactionMs)} unit={t.units.sec} />
      </div>
      {results.length > 0 && (
        <ol className="coach-log">
          {results.map((res) => (
            <li key={res.callout.id} className="coach-log__row">
              <span className="muted tabular">{formatClock(res.callout.t)}</span>
              <ComboCode code={res.callout.combo.join('-')} />
              <span className={`coach-log__status coach-log__status--${res.status}`}>
                <Icon name={res.status === 'hit' ? 'check' : 'close'} size={14} />
                {res.status === 'hit' && res.reactionMs !== null
                  ? t.coach.hit(res.reactionMs)
                  : res.status === 'partial'
                    ? t.coach.partial
                    : t.coach.miss}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * The counter scored against the athlete's own hand labels of this video, when they exist:
 * the honest answer to "how accurate is it?", shown on the real footage.
 */
function AccuracyCard({
  video,
  punches,
  onLabel,
}: {
  video: VideoIdentity;
  punches: RoundResult['punches'];
  onLabel: () => void;
}) {
  const { t, locale } = useI18n();
  const c = t.check;
  const labels = useMemo(() => findLabels(video)?.labels ?? [], [video]);
  const scored = useMemo(
    () =>
      evaluate(
        punches.map((p) => ({ t: p.t / 1000, role: p.role, kind: p.kind })),
        labels,
      ),
    [punches, labels],
  );

  if (labels.length === 0) {
    return (
      <section className="card accuracy-hint">
        <Icon name="tag" size={20} />
        <p>{c.hint}</p>
        <button type="button" className="btn btn--secondary btn--sm" onClick={onLabel}>
          {c.labelIt}
        </button>
      </section>
    );
  }

  const unsure = labels.filter((l) => !l.sure).length;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const share = (part: { correct: number; total: number }) =>
    part.total > 0 ? pct(part.correct / part.total) : '—';
  const times = (list: readonly { t: number }[]) =>
    list.length === 0 ? c.none : list.map((x) => dec(x.t, 2, locale)).join(' · ');

  return (
    <section className="card">
      <div className="card__head">
        <div>
          <h2 className="card__title">{c.title}</h2>
          <p className="card__subtitle">{c.subtitle(labels.length - unsure, unsure)}</p>
        </div>
        <button type="button" className="btn btn--secondary btn--sm" onClick={onLabel}>
          <Icon name="tag" size={16} />
          {t.app.label}
        </button>
      </div>
      <div className="tiles tiles--4" style={{ marginTop: 16 }}>
        <StatTile
          label={c.found}
          value={pct(scored.recall)}
          note={c.of(scored.tp, scored.tp + scored.fn)}
        />
        <StatTile
          label={c.precision}
          value={pct(scored.precision)}
          note={c.of(scored.tp, scored.tp + scored.fp)}
        />
        <StatTile
          label={c.hand}
          value={share(scored.hand)}
          note={scored.hand.total > 0 ? c.of(scored.hand.correct, scored.hand.total) : c.noData}
        />
        <StatTile
          label={c.type}
          value={share(scored.type)}
          note={scored.type.total > 0 ? c.of(scored.type.correct, scored.type.total) : c.noData}
        />
      </div>
      <dl className="accuracy-times">
        <div>
          <dt>
            {c.missed} ({scored.fn})
          </dt>
          <dd className="tabular">{times(scored.missed)}</dd>
        </div>
        <div>
          <dt>
            {c.extra} ({scored.fp})
          </dt>
          <dd className="tabular">{times(scored.extra)}</dd>
        </div>
      </dl>
      {scored.type.total > 0 && (
        <div className="table-scroll">
          <table className="table accuracy-matrix">
            <caption>{c.matrixTitle}</caption>
            <thead>
              <tr>
                <th scope="col">{c.labelled}</th>
                {KINDS_ORDER.map((k) => (
                  <th key={k} scope="col">
                    {t.punch.kind(k)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {KINDS_ORDER.map((row) => (
                <tr key={row}>
                  <th scope="row">{t.punch.kind(row)}</th>
                  {KINDS_ORDER.map((col) => {
                    const n = scored.type.matrix[row][col];
                    return (
                      <td
                        key={col}
                        className={n > 0 ? (row === col ? 'cell--good' : 'cell--bad') : 'muted'}
                      >
                        {n}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Pace against the athlete's previous round: the number a boxer checks first. */
function VersusLast({ perMinute, previous }: { perMinute: number; previous: HistoryEntry }) {
  const { t, locale } = useI18n();
  const change = (perMinute - previous.perMinute) / previous.perMinute;
  const pct = Math.round(Math.abs(change) * 100);
  const when = new Date(previous.startedAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
  });
  return (
    <p className={`versus${change >= 0 ? ' versus--up' : ' versus--down'}`}>
      <Icon name={change >= 0 ? 'arrowUp' : 'arrowDown'} size={14} />
      {pct === 0 ? t.workout.sameAsLast(when) : t.workout.vsLast(pct, change >= 0, when)}
    </p>
  );
}

/** Round by round: how output holds up from the first bell to the last. */
function WorkoutCard({ record }: { record: WorkoutRecord }) {
  const { t, locale } = useI18n();
  const w = t.workout;
  const s = useMemo(() => summarizeWorkout(record.results), [record]);
  const isProgram = record.program.id !== 'custom';
  // Goals count only for rounds that ran their full length.
  const goals = s.lines.flatMap((l) => {
    const target = record.targets[l.round - 1] ?? null;
    return target === null || l.partial ? [] : [metTarget(l.perMinute, target)];
  });
  const maxPace = Math.max(...s.lines.map((l) => l.perMinute), 1);
  const pct = (x: number | null) => {
    if (x === null) return '—';
    const n = Math.round(x * 100);
    return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;
  };
  return (
    <section className="card">
      <h2 className="card__title">{w.cardTitle}</h2>
      <p className="card__subtitle">{w.cardSubtitle}</p>
      <div className="tiles tiles--4" style={{ marginTop: 16 }}>
        <StatTile label={w.totalPunches} value={s.total.toLocaleString(locale)} />
        <StatTile label={w.avgPace} value={Math.round(s.perMinute)} unit={t.history.perMin} />
        <StatTile
          label={w.paceChange}
          value={pct(s.paceChange)}
          note={s.paceChange === null ? w.needFull : w.firstToLast}
        />
        {goals.length > 0 ? (
          <StatTile
            label={t.programs.goalsMet}
            value={`${goals.filter(Boolean).length} / ${goals.length}`}
            note={t.programs.goalsNote}
          />
        ) : (
          <StatTile
            label={w.speedChange}
            value={pct(s.speedChange)}
            note={s.speedChange === null ? w.needFull : w.firstToLast}
          />
        )}
      </div>
      <div className="table-scroll">
        <table className="table workout-table">
          <thead>
            <tr>
              <th scope="col">{w.round}</th>
              {isProgram && <th scope="col">{t.programs.task}</th>}
              <th scope="col">{t.history.punches}</th>
              <th scope="col" className="workout-table__bar-col">
                {t.history.pace}
              </th>
              {goals.length > 0 && <th scope="col">{t.programs.goal}</th>}
              <th scope="col">{t.history.peak}</th>
              <th scope="col">{t.history.drops}</th>
            </tr>
          </thead>
          <tbody>
            {s.lines.map((l) => {
              const plan = record.program.rounds[l.round - 1];
              const target = record.targets[l.round - 1] ?? null;
              const met = target !== null && !l.partial ? metTarget(l.perMinute, target) : null;
              return (
                <tr key={l.round} className={l.partial ? 'workout-table__partial' : undefined}>
                  <td>
                    {l.round}
                    {l.round === s.bestRound && s.lines.length > 1 && (
                      <span className="badge" style={{ marginLeft: 8 }}>
                        {w.best}
                      </span>
                    )}
                    {l.partial && (
                      <span className="muted workout-table__note">
                        {w.partial(formatClock(l.durationMs))}
                      </span>
                    )}
                  </td>
                  {isProgram && (
                    <td className="workout-table__task">
                      {plan ? t.programs.focusShort(plan.focus) : '—'}
                    </td>
                  )}
                  <td>{l.total}</td>
                  <td className="workout-table__bar-col">
                    <span className="workout-bar">
                      <span className="workout-bar__track" aria-hidden="true">
                        <span style={{ transform: `scaleX(${l.perMinute / maxPace})` }} />
                      </span>
                      <span className="tabular">{Math.round(l.perMinute)}</span>
                    </span>
                  </td>
                  {goals.length > 0 && (
                    <td>
                      {target === null ? (
                        '—'
                      ) : (
                        <span
                          className={`goal${met === null ? '' : met ? ' goal--met' : ' goal--missed'}`}
                        >
                          {met !== null && <Icon name={met ? 'check' : 'close'} size={14} />}
                          {target}
                          <span className="visually-hidden">
                            {met === null ? '' : met ? t.programs.met : t.programs.notMet}
                          </span>
                        </span>
                      )}
                    </td>
                  )}
                  <td>{formatSpeed(l.peakSpeed, locale)}</td>
                  <td>{l.guardDrops}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
