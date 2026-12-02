import { useMemo } from 'react';
import type { RoundResult } from '../app/controller';
import { comboStats, findCombos, roleOfNumber } from '../core/combos';
import { summarizeDrill, type CalloutResult } from '../core/drill';
import { punchesToCsv, sessionToJson } from '../core/exportData';
import { KINDS, MIN_PUNCHES_FOR_FATIGUE, ROLES, summarize } from '../core/summary';
import { useI18n } from '../i18n/context';
import { Rich } from '../i18n/I18nProvider';
import { RateChart, SpeedChart } from './charts';
import { StatTile } from './controls';
import { formatClock, formatSpeed } from './format';
import { Icon } from './Icon';

function download(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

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

export function Report({ result, onNewRound }: { result: RoundResult; onNewRound: () => void }) {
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
          <h1 id="report-title" className="report__title">
            {r.title}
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
          <button type="button" className="btn btn--primary btn--sm" onClick={onNewRound}>
            <Icon name="refresh" size={16} />
            {r.newRound}
          </button>
        </div>
      </header>

      <section className="card overview" aria-label={r.overview}>
        <div>
          <div className="hero__value">{summary.total}</div>
          <p className="hero__label">{r.heroLabel(perMinute)}</p>
        </div>
        <div className="tiles">
          <StatTile label={r.peakSpeed} value={formatSpeed(summary.peakSpeed)} unit={t.units.mps} />
          <StatTile label={r.meanSpeed} value={formatSpeed(summary.meanSpeed)} unit={t.units.mps} />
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
                ? `${fatigue.early.toFixed(1)} → ${fatigue.late.toFixed(1)} ${t.units.mps}`
                : r.fatigueNeeds(MIN_PUNCHES_FOR_FATIGUE)
            }
          />
        </div>
      </section>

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
          <table className="table" style={{ marginTop: 16 }}>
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
    </article>
  );
}

function CoachCard({ results }: { results: readonly CalloutResult[] }) {
  const { t } = useI18n();
  const r = t.report;
  const s = summarizeDrill(results);
  const sec = (ms: number | null) => (ms === null ? '—' : (ms / 1000).toFixed(2));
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
