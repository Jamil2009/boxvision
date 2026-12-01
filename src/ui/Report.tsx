import { useMemo } from 'react';
import type { RoundResult } from '../app/controller';
import { SENSITIVITY_SPEED } from '../app/settings';
import { punchesToCsv, sessionToJson } from '../core/exportData';
import { KINDS, MIN_PUNCHES_FOR_FATIGUE, ROLES, summarize } from '../core/summary';
import { RateChart, SpeedChart } from './charts';
import { StatTile } from './controls';
import { formatClock, formatSpeed, KIND_LABEL, ROLE_LABEL } from './format';
import { Icon } from './Icon';

const SOURCE_LABEL: Record<RoundResult['source'], string> = {
  camera: 'Live camera',
  file: 'Video file',
  demo: 'Synthetic demo',
};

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

export function Report({ result, onNewRound }: { result: RoundResult; onNewRound: () => void }) {
  const summary = useMemo(
    () => summarize(result.punches, result.drops, result.durationMs),
    [result],
  );
  const perMinute = Math.round(summary.perMinute);
  const fatigue = summary.fatigue;
  const fileBase = `boxvision_${stamp(result.startedAt)}`;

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
            Round summary
          </h1>
          <p className="report__meta">
            {result.startedAt.toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}{' '}
            · {formatClock(result.durationMs)} · {SOURCE_LABEL[result.source]} ·{' '}
            {result.settings.stance === 'orthodox' ? 'Orthodox' : 'Southpaw'}
            {result.droppedFrames > 0 && ` · ${result.droppedFrames} video frames skipped`}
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
            New round
          </button>
        </div>
      </header>

      <section className="card overview" aria-label="Overview">
        <div>
          <div className="hero__value">{summary.total}</div>
          <p className="hero__label">punches · {perMinute} per minute</p>
        </div>
        <div className="tiles">
          <StatTile label="Peak speed" value={formatSpeed(summary.peakSpeed)} unit="m/s" />
          <StatTile label="Mean speed" value={formatSpeed(summary.meanSpeed)} unit="m/s" />
          <StatTile
            label="Guard drops"
            value={summary.guardDrops}
            note={`${summary.guardDropsByRole.lead} lead · ${summary.guardDropsByRole.rear} rear`}
          />
          <StatTile
            label="Speed, end vs start"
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
                ? `${fatigue.early.toFixed(1)} → ${fatigue.late.toFixed(1)} m/s`
                : `Needs ${MIN_PUNCHES_FOR_FATIGUE}+ punches`
            }
          />
        </div>
      </section>

      {summary.total > 0 && (
        <div className="chart-grid">
          <section className="card">
            <h2 className="card__title">Punch rate</h2>
            <p className="card__subtitle">Punches per {summary.bucketMs / 1000} seconds</p>
            <RateChart buckets={summary.buckets} />
          </section>
          <section className="card">
            <h2 className="card__title">Punch speed</h2>
            <p className="card__subtitle">Peak wrist speed of each punch, m/s</p>
            <SpeedChart punches={result.punches} durationMs={result.durationMs} />
          </section>
        </div>
      )}

      <div className="chart-grid">
        <section className="card">
          <h2 className="card__title">Punch types</h2>
          <p className="card__subtitle">By hand and type</p>
          <table className="table" style={{ marginTop: 16 }}>
            <thead>
              <tr>
                <th scope="col">Hand</th>
                {KINDS.map((k) => (
                  <th key={k} scope="col">
                    {KIND_LABEL[k]}
                  </th>
                ))}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => (
                <tr key={r}>
                  <td>
                    <span className="legend__item">
                      <span className={`swatch swatch--${r}`} aria-hidden="true" />
                      {ROLE_LABEL[r]}
                    </span>
                  </td>
                  {KINDS.map((k) => (
                    <td key={k}>{summary.matrix[r][k]}</td>
                  ))}
                  <td>{summary.byRole[r]}</td>
                </tr>
              ))}
              <tr className="table__total">
                <td>Total</td>
                {KINDS.map((k) => (
                  <td key={k}>{summary.matrix.lead[k] + summary.matrix.rear[k]}</td>
                ))}
                <td>{summary.total}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2 className="card__title">How this is measured</h2>
          <div className="method" style={{ marginTop: 12 }}>
            <p>
              <strong>Pose.</strong> MediaPipe Pose ({result.settings.model} model) finds 33 body
              landmarks in each frame, on this device.
            </p>
            <p>
              <strong>Punch.</strong> The arm's extension (shoulder-to-wrist distance ÷ arm length)
              rises fast and the wrist peaks above {SENSITIVITY_SPEED[result.settings.sensitivity]}{' '}
              m/s relative to the shoulder.
            </p>
            <p>
              <strong>Type.</strong> Straight if the elbow opens past 145°, uppercut if the wrist
              travels mainly upwards, otherwise hook. Rule-based (v1); a trained classifier is next.
            </p>
            <p>
              <strong>Guard.</strong> A wrist below the jaw line for more than 0.5 s outside a punch
              counts as one drop.
            </p>
          </div>
        </section>
      </div>
    </article>
  );
}
