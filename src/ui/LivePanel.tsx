import type { Phase, Snapshot, SourceKind } from '../app/controller';
import type { HandRole } from '../core/types';
import { StatTile } from './controls';
import { formatClock, formatSpeed, punchName } from './format';
import { Icon } from './Icon';
import { GuideLink } from './SetupGuide';

interface LivePanelProps {
  source: SourceKind | null;
  phase: Phase;
  canStart: boolean;
  snapshot: Snapshot;
  onCamera: () => void;
  onUpload: () => void;
  onDemo: () => void;
  onGuide: () => void;
  onToggleRound: () => void;
}

const START_LABEL: Record<SourceKind, string> = {
  camera: 'Start round',
  file: 'Analyze video',
  demo: 'Start demo round',
};

/** Per-minute rate needs a few seconds of data before it means anything. */
const MIN_RATE_MS = 10_000;

export function LivePanel({
  source,
  phase,
  canStart,
  snapshot,
  onCamera,
  onUpload,
  onDemo,
  onGuide,
  onToggleRound,
}: LivePanelProps) {
  const running = phase === 'running';
  const { punches, drops, elapsedMs } = snapshot;
  const peak = punches.length > 0 ? Math.max(...punches.map((p) => p.peakSpeed)) : null;
  const perMinute =
    elapsedMs >= MIN_RATE_MS ? Math.round(punches.length / (elapsedMs / 60_000)) : null;
  const counts: Record<HandRole, number> = {
    lead: punches.filter((p) => p.role === 'lead').length,
    rear: punches.filter((p) => p.role === 'rear').length,
  };
  const recent = punches.slice(-6).reverse();

  return (
    <>
      <div className="panel__section">
        <div className="panel__heading">
          Input
          <GuideLink onClick={onGuide} label="Set-up guide" />
        </div>
        <div className="segmented" role="group" aria-label="Input source">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={source === 'camera'}
            disabled={running}
            onClick={onCamera}
          >
            <Icon name="camera" size={16} />
            Camera
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={source === 'file'}
            disabled={running}
            onClick={onUpload}
          >
            <Icon name="upload" size={16} />
            Video
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={source === 'demo'}
            disabled={running}
            onClick={onDemo}
          >
            <Icon name="play" size={14} />
            Demo
          </button>
        </div>
        <button
          type="button"
          className={`btn btn--lg btn--block ${running ? 'btn--stop' : 'btn--primary'}`}
          disabled={!running && !canStart}
          onClick={onToggleRound}
        >
          {running ? (
            <>
              <span className="stop-square" aria-hidden="true" />
              Stop round
            </>
          ) : (
            START_LABEL[source ?? 'camera']
          )}
          <span className="kbd" aria-hidden="true">
            Space
          </span>
        </button>
      </div>

      <div className="panel__section" aria-live="off">
        <div className="panel__heading">
          {running ? 'This round' : 'Live'}
          {running && <span className="panel__hint tabular">{formatClock(elapsedMs)} elapsed</span>}
        </div>
        <div className="tiles">
          <StatTile label="Punches" value={punches.length} />
          <StatTile label="Per minute" value={perMinute ?? '—'} />
          <StatTile label="Peak speed" value={formatSpeed(peak)} unit="m/s" />
          <StatTile label="Guard drops" value={drops.length} />
        </div>
        <HandSplit counts={counts} />
      </div>

      <div className="panel__section">
        <div className="panel__heading">Recent punches</div>
        {recent.length === 0 ? (
          <p className="feed__empty">
            {running ? 'Throw a punch — it will appear here.' : 'Start a round to log punches.'}
          </p>
        ) : (
          <ul className="feed">
            {recent.map((p) => (
              <li key={p.id} className="feed__row">
                <span className="muted tabular">{formatClock(p.t)}</span>
                <span className="feed__what">
                  <span className={`swatch swatch--${p.role}`} aria-hidden="true" />
                  {punchName(p.role, p.kind)}
                </span>
                <span className="tabular">{p.peakSpeed.toFixed(1)} m/s</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function HandSplit({ counts }: { counts: Record<HandRole, number> }) {
  const total = counts.lead + counts.rear;
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div
        className={`split-bar${total === 0 ? ' split-bar--empty' : ''}`}
        role="img"
        aria-label={`Lead hand ${counts.lead} punches, rear hand ${counts.rear} punches`}
      >
        {total > 0 &&
          (['lead', 'rear'] as const)
            .filter((r) => counts[r] > 0)
            .map((r) => (
              <span
                key={r}
                className="split-bar__part"
                style={{ flexGrow: counts[r], background: `var(--${r})` }}
              />
            ))}
      </div>
      <div className="legend">
        <span className="legend__item">
          <span className="swatch swatch--lead" aria-hidden="true" />
          Lead <span className="legend__value tabular">{counts.lead}</span>
        </span>
        <span className="legend__item">
          <span className="swatch swatch--rear" aria-hidden="true" />
          Rear <span className="legend__value tabular">{counts.rear}</span>
        </span>
      </div>
    </div>
  );
}
