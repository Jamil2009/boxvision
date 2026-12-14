import type { CSSProperties, RefObject } from 'react';
import type {
  CoachState,
  EngineStatus,
  RoundResult,
  Snapshot,
  SourceKind,
} from '../app/controller';
import type { TrackingQuality } from '../core/analyzer';
import { roleOfNumber } from '../core/combos';
import { metTarget, type Program, type RoundFocus } from '../core/programs';
import { useI18n } from '../i18n/context';
import { formatClock } from './format';
import { Icon } from './Icon';
import { GuideLink } from './SetupGuide';

interface StageProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  source: SourceKind | null;
  aspect: number;
  mirror: boolean;
  engine: EngineStatus;
  snapshot: Snapshot;
  roundLengthSec: number;
  error: string | null;
  /** The workout round running now: number, focus and pace target. */
  workout: {
    index: number;
    total: number;
    focus: RoundFocus | null;
    target: number | null;
    programId: Program['id'];
  } | null;
  /** The rest between rounds, while it runs, and what the next round asks for. */
  rest: {
    leftMs: number;
    lastRound: RoundResult | null;
    next: { focus: RoundFocus | null; target: number | null; programId: Program['id'] } | null;
  } | null;
  onSkipRest: () => void;
  onEndWorkout: () => void;
  /** Closes the camera or video; null while it can't be closed (a round or rest is running). */
  onRemove: (() => void) | null;
  onCamera: () => void;
  onUpload: () => void;
  onDemo: () => void;
  onGuide: () => void;
}

export function Stage({
  videoRef,
  canvasRef,
  source,
  aspect,
  mirror,
  engine,
  snapshot,
  roundLengthSec,
  error,
  workout,
  rest,
  onSkipRest,
  onEndWorkout,
  onRemove,
  onCamera,
  onUpload,
  onDemo,
  onGuide,
}: StageProps) {
  const { t } = useI18n();
  const usesVideo = source === 'camera' || source === 'file';
  const running = snapshot.phase === 'running';
  const limitMs = roundLengthSec * 1000;
  const clockMs = limitMs > 0 ? Math.max(0, limitMs - snapshot.elapsedMs) : snapshot.elapsedMs;
  // Pace needs a few seconds of punching before it means anything.
  const paceNow =
    snapshot.elapsedMs >= 10_000
      ? Math.round(snapshot.punches.length / (snapshot.elapsedMs / 60_000))
      : null;
  const target = running ? (workout?.target ?? null) : null;

  return (
    <section
      className={`stage${source === null ? ' stage--empty' : ''}`}
      style={{ '--aspect': aspect } as CSSProperties}
      aria-label={t.stage.label}
    >
      <video
        ref={videoRef}
        className={`stage__video${mirror && source === 'camera' ? ' stage__video--mirror' : ''}`}
        hidden={!usesVideo}
        muted
        playsInline
        disablePictureInPicture
      />
      <canvas ref={canvasRef} className="stage__canvas" aria-hidden="true" />

      {source !== null && (
        <div className="stage__hud">
          <div className="stage__hud-row">
            <div className="stage__hud-start">
              <StatusChip source={source} quality={snapshot.quality} running={running} />
              {running && workout && (
                <span className="chip tabular">
                  {t.workout.roundOf(workout.index, workout.total)}
                  {workout.programId !== 'custom' && workout.focus && (
                    <span className="chip__extra">· {t.programs.focusShort(workout.focus)}</span>
                  )}
                </span>
              )}
              {target !== null && (
                <span
                  className={`chip tabular target-chip${
                    paceNow === null
                      ? ''
                      : metTarget(paceNow, target)
                        ? ' target-chip--ok'
                        : ' target-chip--low'
                  }`}
                >
                  <Icon
                    name={
                      paceNow === null ? 'target' : metTarget(paceNow, target) ? 'check' : 'arrowUp'
                    }
                    size={14}
                  />
                  {paceNow === null
                    ? t.programs.target(target)
                    : t.programs.paceNow(paceNow, target)}
                </span>
              )}
            </div>
            <div className="stage__hud-end">
              {running && (
                <span
                  className={`round-clock tabular${
                    limitMs > 0 && clockMs <= 10_000 ? ' round-clock--final' : ''
                  }`}
                  role="timer"
                  aria-label={limitMs > 0 ? t.stage.timeRemaining : t.stage.timeElapsed}
                >
                  {formatClock(clockMs)}
                </span>
              )}
              {onRemove && (
                <button
                  type="button"
                  className="stage__close"
                  aria-label={t.stage.remove[source]}
                  title={t.stage.remove[source]}
                  onClick={onRemove}
                >
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
          </div>
          <div aria-live="assertive" className="stage__alerts">
            {running && snapshot.guardDown && (
              <span className="guard-alert">
                <Icon name="alert" size={20} />
                {t.stage.handsUp(t.punch.hand(snapshot.guardDown))}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Always mounted: screen readers ignore live regions that appear with their content. */}
      <div className="stage__coach" aria-live="assertive" aria-atomic="true">
        {snapshot.coach && <CoachCall coach={snapshot.coach} />}
      </div>

      {rest && workout && (
        <div className="stage__overlay stage__overlay--glass">
          <div className="rest" role="timer" aria-label={t.workout.rest}>
            <span className="rest__label">{t.workout.rest}</span>
            <span className="rest__clock tabular">
              {formatClock(Math.ceil(rest.leftMs / 1000) * 1000)}
            </span>
            <span className="rest__next">{t.workout.next(workout.index + 1, workout.total)}</span>
            {rest.next?.focus && rest.next.programId !== 'custom' && (
              <span className="rest__focus">
                {t.programs.focus(rest.next.focus)}
                {rest.next.target !== null && ` · ${t.programs.target(rest.next.target)}`}
              </span>
            )}
            {rest.lastRound && (
              <span className="rest__last tabular">
                {t.workout.lastRound(
                  workout.index,
                  rest.lastRound.punches.length,
                  Math.round(
                    rest.lastRound.punches.length /
                      Math.max(rest.lastRound.durationMs / 60_000, 1 / 60),
                  ),
                )}
              </span>
            )}
            <div className="rest__actions">
              <button type="button" className="btn btn--primary btn--sm" onClick={onSkipRest}>
                <Icon name="play" size={14} />
                {t.workout.startNow}
              </button>
              <button type="button" className="btn btn--secondary btn--sm" onClick={onEndWorkout}>
                {t.workout.finish}
              </button>
            </div>
          </div>
        </div>
      )}

      {snapshot.progress !== null && (
        <div
          className="stage__progress"
          role="progressbar"
          aria-label={t.stage.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(snapshot.progress * 100)}
        >
          <span style={{ transform: `scaleX(${snapshot.progress})` }} />
        </div>
      )}

      {source === null && (
        <div className="stage__overlay">
          <div className="empty">
            <h2 className="empty__title">{t.stage.setupTitle}</h2>
            <ol className="empty__steps">
              {t.stage.steps.map((step, i) => (
                <li key={i}>
                  <span className="empty__num">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
            <div className="empty__actions">
              <button type="button" className="btn btn--primary" onClick={onCamera}>
                <Icon name="camera" />
                {t.stage.useCamera}
              </button>
              <button type="button" className="btn btn--secondary" onClick={onUpload}>
                <Icon name="upload" />
                {t.stage.analyzeVideo}
              </button>
              <button type="button" className="btn btn--secondary" onClick={onDemo}>
                <Icon name="play" size={16} />
                {t.stage.tryDemo}
              </button>
            </div>
            <GuideLink onClick={onGuide} />
          </div>
        </div>
      )}

      {usesVideo && engine.state === 'loading' && (
        <div className="stage__overlay stage__overlay--glass">
          <div className="status" role="status">
            <span className="spinner" aria-hidden="true" />
            {t.stage.loadingModel}
          </div>
        </div>
      )}

      {usesVideo && engine.state === 'error' && (
        <div className="stage__overlay">
          <div className="status" role="alert">
            <Icon name="alert" size={22} />
            <p className="error-text">{t.stage.modelFailed(engine.message)}</p>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={source === 'camera' ? onCamera : onUpload}
            >
              <Icon name="refresh" size={16} />
              {t.stage.tryAgain}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** The coach's call: big punch numbers in hand colours, then the verdict. */
function CoachCall({ coach }: { coach: CoachState }) {
  const { t } = useI18n();
  const { active, last } = coach;
  if (active) {
    return (
      <div className="coach-call" key={active.id}>
        <span className="coach-call__label">{t.coach.throw}</span>
        <span className="coach-call__combo">
          {active.combo.map((n, i) => (
            <span key={i} className={`coach-call__num coach-call__num--${roleOfNumber(n)}`}>
              {n}
            </span>
          ))}
        </span>
      </div>
    );
  }
  if (last) {
    const ok = last.status === 'hit';
    return (
      <div className={`coach-verdict coach-verdict--${last.status}`} key={`r${last.callout.id}`}>
        <Icon name={ok ? 'check' : 'close'} size={18} />
        {ok && last.reactionMs !== null
          ? t.coach.hit(last.reactionMs)
          : last.status === 'partial'
            ? t.coach.partial
            : t.coach.miss}
      </div>
    );
  }
  return <div className="coach-verdict coach-verdict--idle">{t.coach.getReady}</div>;
}

function StatusChip({
  source,
  quality,
  running,
}: {
  source: SourceKind;
  quality: TrackingQuality;
  running: boolean;
}) {
  const { t } = useI18n();
  if (source === 'demo') {
    return (
      <span className="chip">
        <span className={`chip__dot${running ? ' chip__dot--rec' : ''}`} />
        {t.stage.demoChip}
      </span>
    );
  }
  const warn = quality === 'partial' || quality === 'faceHidden';
  const dot = warn
    ? ' chip__dot--warn'
    : running
      ? ' chip__dot--rec'
      : quality === 'good'
        ? ' chip__dot--live'
        : '';
  return (
    <span className={`chip${warn ? ' chip--warn' : ''}`}>
      <span className={`chip__dot${dot}`} />
      {t.stage.quality[quality]}
    </span>
  );
}
