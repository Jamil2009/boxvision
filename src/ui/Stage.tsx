import type { CSSProperties, RefObject } from 'react';
import type { EngineStatus, Snapshot, SourceKind } from '../app/controller';
import type { TrackingQuality } from '../core/analyzer';
import { formatClock, ROLE_LABEL } from './format';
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
  onCamera,
  onUpload,
  onDemo,
  onGuide,
}: StageProps) {
  const usesVideo = source === 'camera' || source === 'file';
  const running = snapshot.phase === 'running';
  const limitMs = roundLengthSec * 1000;
  const clockMs = limitMs > 0 ? Math.max(0, limitMs - snapshot.elapsedMs) : snapshot.elapsedMs;

  return (
    <section
      className={`stage${source === null ? ' stage--empty' : ''}`}
      style={{ '--aspect': aspect } as CSSProperties}
      aria-label="Camera view"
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
            <StatusChip source={source} quality={snapshot.quality} running={running} />
            {running && (
              <span
                className="round-clock tabular"
                role="timer"
                aria-label={limitMs > 0 ? 'Time remaining' : 'Time elapsed'}
              >
                {formatClock(clockMs)}
              </span>
            )}
          </div>
          <div aria-live="assertive" style={{ display: 'flex', justifyContent: 'center' }}>
            {running && snapshot.guardDown && (
              <span className="guard-alert">
                <Icon name="alert" size={20} />
                Hands up · {ROLE_LABEL[snapshot.guardDown].toLowerCase()} hand
              </span>
            )}
          </div>
        </div>
      )}

      {snapshot.progress !== null && (
        <div
          className="stage__progress"
          role="progressbar"
          aria-label="Video analysis progress"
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
            <h2 className="empty__title">Set up your round</h2>
            <ol className="empty__steps">
              <li>
                <span className="empty__num">1</span>
                Put the phone 2–3 m away, facing you at a slight angle.
              </li>
              <li>
                <span className="empty__num">2</span>
                Keep your head, both arms and hips in frame.
              </li>
              <li>
                <span className="empty__num">3</span>
                Use good light; 60 fps video catches fast punches best.
              </li>
            </ol>
            {error && (
              <p className="error-text" role="alert">
                {error}
              </p>
            )}
            <div className="empty__actions">
              <button type="button" className="btn btn--primary" onClick={onCamera}>
                <Icon name="camera" />
                Use camera
              </button>
              <button type="button" className="btn btn--secondary" onClick={onUpload}>
                <Icon name="upload" />
                Analyze a video
              </button>
              <button type="button" className="btn btn--secondary" onClick={onDemo}>
                <Icon name="play" size={16} />
                Try the demo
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
            Loading pose model…
          </div>
        </div>
      )}

      {usesVideo && engine.state === 'error' && (
        <div className="stage__overlay">
          <div className="status" role="alert">
            <Icon name="alert" size={22} />
            <p className="error-text">The pose model failed to load: {engine.message}</p>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={source === 'camera' ? onCamera : onUpload}
            >
              <Icon name="refresh" size={16} />
              Try again
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Framing feedback: tells the athlete what to fix, since accuracy depends on it. */
const QUALITY_TEXT: Record<TrackingQuality, string> = {
  none: 'No athlete in frame',
  good: 'Athlete tracked',
  partial: 'Step back — keep both arms in frame',
  faceHidden: 'Face the camera to check your guard',
};

function StatusChip({
  source,
  quality,
  running,
}: {
  source: SourceKind;
  quality: TrackingQuality;
  running: boolean;
}) {
  if (source === 'demo') {
    return (
      <span className="chip">
        <span className={`chip__dot${running ? ' chip__dot--rec' : ''}`} />
        Synthetic demo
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
    <span className={`chip${warn ? ' chip--warn' : ''}`} role="status">
      <span className={`chip__dot${dot}`} />
      {QUALITY_TEXT[quality]}
    </span>
  );
}
