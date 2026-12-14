import { dec } from '../i18n/number';
import type { Phase, Snapshot, SourceKind } from '../app/controller';
import { programDurationSec, type Program } from '../core/programs';
import type { HandRole } from '../core/types';
import { useI18n } from '../i18n/context';
import { StatTile } from './controls';
import { formatClock, formatSpeed } from './format';
import { Icon } from './Icon';
import { GuideLink } from './SetupGuide';

interface LivePanelProps {
  source: SourceKind | null;
  phase: Phase;
  canStart: boolean;
  /** A round or a rest is running: the input can't change. */
  locked: boolean;
  /** The workout the start button will begin, when more than one round is set. */
  plan: Program | null;
  /** Pace target of the running round, punches per minute. */
  target: number | null;
  workout: { index: number; total: number; resting: boolean } | null;
  snapshot: Snapshot;
  onCamera: () => void;
  onUpload: () => void;
  onDemo: () => void;
  onGuide: () => void;
  onToggleRound: () => void;
}

/** Per-minute rate needs a few seconds of data before it means anything. */
const MIN_RATE_MS = 10_000;

export function LivePanel({
  source,
  phase,
  canStart,
  locked,
  plan,
  workout,
  target,
  snapshot,
  onCamera,
  onUpload,
  onDemo,
  onGuide,
  onToggleRound,
}: LivePanelProps) {
  const { t, locale } = useI18n();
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

  const sources: { kind: SourceKind; icon: 'camera' | 'upload' | 'play'; onClick: () => void }[] = [
    { kind: 'camera', icon: 'camera', onClick: onCamera },
    { kind: 'file', icon: 'upload', onClick: onUpload },
    { kind: 'demo', icon: 'play', onClick: onDemo },
  ];

  return (
    <>
      <div className="panel__section">
        <div className="panel__heading">
          {t.panel.input}
          <GuideLink onClick={onGuide} label={t.panel.guide} />
        </div>
        <div className="segmented" role="group" aria-label={t.panel.inputLabel}>
          {sources.map((s) => (
            <button
              key={s.kind}
              type="button"
              className="seg-btn"
              aria-pressed={source === s.kind}
              disabled={locked}
              onClick={s.onClick}
            >
              <Icon name={s.icon} size={s.icon === 'play' ? 14 : 16} />
              {t.source[s.kind]}
            </button>
          ))}
        </div>
        <button
          id="round-toggle"
          type="button"
          className={`btn btn--lg btn--block ${running ? 'btn--stop' : 'btn--primary'}`}
          disabled={!running && !canStart}
          onClick={onToggleRound}
        >
          {running ? (
            <>
              <span className="stop-square" aria-hidden="true" />
              {t.panel.stop}
            </>
          ) : workout?.resting ? (
            t.workout.startRound(workout.index + 1)
          ) : plan?.id === 'lesson' ? (
            t.course.start
          ) : plan ? (
            t.workout.start
          ) : (
            t.panel.start[source ?? 'camera']
          )}
          <span className="kbd" aria-hidden="true">
            {t.panel.space}
          </span>
        </button>
        {plan && !running && !workout?.resting && (
          <p className="panel__hint workout-plan tabular">
            {plan.id === 'lesson' && plan.rounds[0]?.focus.kind === 'lesson'
              ? `${t.programs.names.lesson}: ${t.course.lessons[plan.rounds[0].focus.id].title} · ${formatClock(
                  plan.rounds[0].lengthSec * 1000,
                )}`
              : plan.id === 'custom'
                ? t.workout.plan(
                    plan.rounds.length,
                    formatClock((plan.rounds[0]?.lengthSec ?? 0) * 1000),
                    formatClock(plan.restSec * 1000),
                  )
                : `${t.programs.names[plan.id]} · ${t.programs.summary(
                    plan.rounds.length,
                    formatClock(programDurationSec(plan) * 1000),
                  )}`}
          </p>
        )}
      </div>

      <div className="panel__section" aria-live="off">
        <div className="panel__heading">
          {running ? t.panel.thisRound : t.panel.live}
          {running && (
            <span className="panel__hint tabular">{t.panel.elapsed(formatClock(elapsedMs))}</span>
          )}
        </div>
        <div className="tiles">
          <StatTile label={t.panel.punches} value={punches.length} />
          <StatTile
            label={t.panel.perMinute}
            value={perMinute ?? '—'}
            note={target === null ? undefined : t.programs.target(target)}
          />
          <StatTile
            label={t.panel.peakSpeed}
            value={formatSpeed(peak, locale)}
            unit={t.units.mps}
          />
          <StatTile label={t.panel.guardDrops} value={drops.length} />
        </div>
        <HandSplit counts={counts} />
      </div>

      <div className="panel__section">
        <div className="panel__heading">{t.panel.recent}</div>
        {recent.length === 0 ? (
          <p className="feed__empty">{running ? t.panel.emptyRunning : t.panel.emptyIdle}</p>
        ) : (
          <ul className="feed">
            {recent.map((p) => (
              <li key={p.id} className="feed__row">
                <span className="muted tabular">{formatClock(p.t)}</span>
                <span className="feed__what">
                  <span className={`swatch swatch--${p.role}`} aria-hidden="true" />
                  {t.punch.name(p.role, p.kind)}
                </span>
                <span className="tabular">
                  {dec(p.peakSpeed, 1, locale)} {t.units.mps}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function HandSplit({ counts }: { counts: Record<HandRole, number> }) {
  const { t } = useI18n();
  const total = counts.lead + counts.rear;
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div
        className={`split-bar${total === 0 ? ' split-bar--empty' : ''}`}
        role="img"
        aria-label={t.panel.splitLabel(counts.lead, counts.rear)}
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
        {(['lead', 'rear'] as const).map((r) => (
          <span key={r} className="legend__item">
            <span className={`swatch swatch--${r}`} aria-hidden="true" />
            {t.punch.role(r)} <span className="legend__value tabular">{counts[r]}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
