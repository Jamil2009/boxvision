import { useFocusOnMount } from './useFocusOnMount';
import { dec } from '../i18n/number';
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { VideoIdentity } from '../app/controller';
import { exportLabels, findLabels, saveLabels } from '../app/labelStore';
import { evaluate, type Detection } from '../core/evaluation';
import {
  addLabel,
  labelKind,
  labelRole,
  parseLabelFile,
  removeNearest,
  type PunchLabel,
} from '../core/labels';
import { useI18n } from '../i18n/context';
import { Segmented } from './controls';
import { download } from './download';
import { Icon } from './Icon';

/** The detector's punches from the last analysis of a video, for side-by-side comparison. */
export interface DetectorRun {
  video: VideoIdentity;
  detections: Detection[];
}

interface LabelerProps {
  /** The video being labelled and its object URL; the parent remounts this view when it changes. */
  file: File | null;
  url: string | null;
  onPickFile: (file: File) => void;
  /** Closes the video (labels stay saved). */
  onClose: () => void;
  lastRun: DetectorRun | null;
  onAnalyze: (file: File) => void;
}

const SPEEDS = [0.25, 0.5, 1] as const;
type Speed = (typeof SPEEDS)[number];
const FALLBACK_FRAME_SEC = 1 / 30;
/** A label this close to the playhead is "the current one" in the list. */
const CURRENT_SEC = 0.12;

const sameVideo = (a: VideoIdentity, b: VideoIdentity): boolean =>
  a.name === b.name && Math.abs(a.durationSec - b.durationSec) < 0.05;

/** requestVideoFrameCallback is typed as always present, but older Firefox lacks it. */
const hasFrameCallback = (v: HTMLVideoElement): boolean =>
  'requestVideoFrameCallback' in (v as object);

/**
 * Hand labelling of punches: the ground truth the counter is measured against. Watch slowly,
 * press the punch number at full extension; labels save on this device as you go.
 */
export function Labeler({ file, url, onPickFile, onClose, lastRun, onAnalyze }: LabelerProps) {
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const { t, locale } = useI18n();
  const l = t.labeler;
  const secs = (n: number): string => dec(n, 2, locale);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const undoRef = useRef<PunchLabel[][]>([]);
  /** Smallest gap seen between decoded frames = one frame; Infinity until measured. */
  const frameSecRef = useRef(Infinity);

  const [video, setVideo] = useState<VideoIdentity | null>(null);
  const [labels, setLabels] = useState<PunchLabel[]>([]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(0.25);
  const [frameSec, setFrameSec] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const [undoDepth, setUndoDepth] = useState(0);
  /** Touch and mouse: the next mark from the pad is unsure (Shift does this on a keyboard). */
  const [unsureNext, setUnsureNext] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.defaultPlaybackRate = speed;
    v.playbackRate = speed;
  }, [speed, url]);

  // While playing: follow the playhead every frame and measure the frame duration.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !playing) return;
    let alive = true;
    let raf = 0;
    let handle = 0;
    let last = -1;
    const tick = (): void => {
      setTime(v.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    if (hasFrameCallback(v)) {
      const onFrame = (_now: number, meta: VideoFrameCallbackMetadata): void => {
        if (!alive) return;
        const gap = meta.mediaTime - last;
        if (last >= 0 && gap > 1 / 240 && gap < frameSecRef.current - 1e-4) {
          frameSecRef.current = gap;
          setFrameSec(gap);
        }
        last = meta.mediaTime;
        handle = v.requestVideoFrameCallback(onFrame);
      };
      handle = v.requestVideoFrameCallback(onFrame);
    }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      if (handle && hasFrameCallback(v)) v.cancelVideoFrameCallback(handle);
    };
  }, [playing]);

  const announce = (text: string): void => {
    setNotice({ id: performance.now(), text });
  };

  const onMetadata = (v: HTMLVideoElement): void => {
    if (!file || !Number.isFinite(v.duration)) return;
    const id: VideoIdentity = { name: file.name, sizeBytes: file.size, durationSec: v.duration };
    setVideo(id);
    setLabels(findLabels(id)?.labels ?? []);
  };

  const labelName = (x: PunchLabel): string => {
    const role = labelRole(x);
    const kind = labelKind(x);
    return role && kind ? t.punch.name(role, kind) : l.anyPunch;
  };

  const commit = (next: PunchLabel[], message: string): void => {
    if (!video) return;
    undoRef.current.push(labels);
    if (undoRef.current.length > 300) undoRef.current.shift();
    setUndoDepth(undoRef.current.length);
    setLabels(next);
    saveLabels(video, next);
    announce(message);
  };

  const mark = (number: number | null, sure: boolean): void => {
    const v = videoRef.current;
    if (!v) return;
    const label: PunchLabel = { t: Math.round(v.currentTime * 1000) / 1000, number, sure };
    const text = `${label.number ?? '?'} · ${labelName(label)} · ${secs(label.t)} ${t.units.sec}`;
    commit(addLabel(labels, label), sure ? text : `${text} · ${l.unsure}`);
  };

  const removeAt = (at: number): void => {
    const next = removeNearest(labels, at);
    const gone = labels.find((x) => !next.includes(x));
    if (gone) commit(next, l.removed(`${secs(gone.t)} ${t.units.sec}`));
    else announce(l.nothingNear);
  };

  const undo = (): void => {
    const prev = undoRef.current.pop();
    if (!prev || !video) return;
    setUndoDepth(undoRef.current.length);
    setLabels(prev);
    saveLabels(video, prev);
    announce(l.undone);
  };

  const seek = (to: number): void => {
    const v = videoRef.current;
    if (!v || !video) return;
    const clamped = Math.min(Math.max(to, 0), video.durationSec);
    v.currentTime = clamped;
    setTime(clamped);
  };

  const step = (by: number): void => {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    seek(v.currentTime + by);
  };

  const togglePlay = (): void => {
    const v = videoRef.current;
    if (!v || !video) return;
    if (v.paused) void v.play();
    else v.pause();
  };

  const frameStep = (): number => frameSec ?? FALLBACK_FRAME_SEC;

  const onKey = useEffectEvent((e: KeyboardEvent): void => {
    if (!video) return;
    const target = e.target as HTMLElement | null;
    // Text fields keep their keys; the speed radios don't need digits or Delete.
    if (target?.closest('select, textarea, [contenteditable="true"]')) return;
    if (target instanceof HTMLInputElement && target.type !== 'radio') return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const digit = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
    if (digit || e.code === 'KeyX') {
      e.preventDefault();
      if (e.repeat) return; // a held key is one mark, not one per auto-repeat
      mark(digit ? Number(digit[1] ?? 0) : null, !e.shiftKey);
      return;
    }
    const v = videoRef.current;
    switch (e.code) {
      case 'Space':
        if (target?.closest('button')) return; // the focused button handles it
        e.preventDefault();
        togglePlay();
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        e.preventDefault();
        step((e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : frameStep()));
        break;
      case 'ArrowUp':
      case 'ArrowDown': {
        e.preventDefault();
        const i = SPEEDS.indexOf(speed) + (e.code === 'ArrowUp' ? 1 : -1);
        const next = SPEEDS[Math.min(Math.max(i, 0), SPEEDS.length - 1)];
        if (next) setSpeed(next);
        break;
      }
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        if (v) removeAt(v.currentTime);
        break;
    }
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      onKey(e);
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
    };
  }, []);

  const importFile = async (f: File): Promise<void> => {
    if (!video) return;
    const parsed = parseLabelFile(await f.text());
    if (!parsed) {
      window.alert(l.importBad);
      return;
    }
    if (parsed.video.name !== video.name && !window.confirm(l.importOther(parsed.video.name))) {
      return;
    }
    if (labels.length > 0 && !window.confirm(l.importReplace)) return;
    commit(parsed.labels, l.imported(parsed.labels.length));
  };

  const exportFile = (): void => {
    if (!video) return;
    const base = video.name.replace(/\.[^.]+$/, '');
    download(`${base}.labels.json`, exportLabels(saveLabels(video, labels)), 'application/json');
  };

  // Detector comparison, when the last analysis was of this same video.
  const run = lastRun && video && sameVideo(lastRun.video, video) ? lastRun : null;
  const scored = useMemo(() => (run ? evaluate(run.detections, labels) : null), [run, labels]);
  const missed = useMemo(() => new Set(scored?.missed ?? []), [scored]);
  const extra = useMemo(() => new Set(scored?.extra ?? []), [scored]);

  const sureCount = labels.filter((x) => x.sure).length;
  const duration = video?.durationSec ?? 0;
  const progress = duration > 0 ? time / duration : 0;
  const pct = (at: number): string => `${duration > 0 ? (at / duration) * 100 : 0}%`;
  const currentLabel = labels.find((x) => Math.abs(x.t - time) <= CURRENT_SEC) ?? null;

  const scrub = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === 'mouse' && e.buttons !== 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    seek(((e.clientX - rect.left) / rect.width) * duration);
  };

  return (
    <article className="report labeler" aria-labelledby="labeler-title">
      <header className="report__head">
        <div>
          <h1 id="labeler-title" className="report__title" ref={titleRef} tabIndex={-1}>
            {l.title}
          </h1>
          {file ? (
            <p className="report__meta labeler__file">
              <span>{file.name}</span>
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                aria-label={l.close}
                title={l.close}
                onClick={onClose}
              >
                <Icon name="close" size={14} />
              </button>
            </p>
          ) : (
            <p className="report__meta">{l.subtitle}</p>
          )}
        </div>
        <div className="report__actions">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="upload" size={16} />
            {file ? l.changeVideo : l.chooseVideo}
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={!video}
            onClick={() => importRef.current?.click()}
          >
            <Icon name="arrowUp" size={16} />
            {l.import}
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={!video || labels.length === 0}
            onClick={exportFile}
          >
            <Icon name="download" size={16} />
            {l.export}
          </button>
          {file && (
            <button
              type="button"
              className="btn btn--primary btn--sm"
              disabled={!video}
              onClick={() => {
                onAnalyze(file);
              }}
            >
              <Icon name="play" size={16} />
              {l.analyze}
            </button>
          )}
        </div>
      </header>

      {!url ? (
        <section className="card labeler-empty">
          <Icon name="tag" size={28} />
          <h2 className="card__title">{l.emptyTitle}</h2>
          <p>{l.emptyText}</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="upload" size={18} />
            {l.chooseVideo}
          </button>
        </section>
      ) : (
        <div className="labeler__grid">
          <section className="card labeler__player">
            <div className="labeler__video">
              <video
                ref={videoRef}
                src={url}
                muted
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  onMetadata(e.currentTarget);
                }}
                onPlay={() => {
                  setPlaying(true);
                }}
                onPause={(e) => {
                  setPlaying(false);
                  setTime(e.currentTarget.currentTime);
                }}
                onSeeked={(e) => {
                  setTime(e.currentTarget.currentTime);
                }}
                onClick={togglePlay}
              />
              {notice && (
                <div key={notice.id} className="labeler__notice" aria-hidden="true">
                  {notice.text}
                </div>
              )}
              {currentLabel && (
                <div className="labeler__current" aria-hidden="true">
                  <LabelChip label={currentLabel} />
                </div>
              )}
            </div>
            <div className="visually-hidden" aria-live="polite">
              {notice?.text}
            </div>

            <div className="transport">
              <button
                type="button"
                className="icon-btn"
                aria-label={l.prevFrame}
                title={`${l.prevFrame} (←)`}
                disabled={!video}
                onClick={() => {
                  step(-frameStep());
                }}
              >
                <Icon name="frameBack" size={18} />
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--sm transport__play"
                disabled={!video}
                onClick={togglePlay}
              >
                <Icon name={playing ? 'pause' : 'play'} size={16} />
                {playing ? l.pause : l.play}
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={l.nextFrame}
                title={`${l.nextFrame} (→)`}
                disabled={!video}
                onClick={() => {
                  step(frameStep());
                }}
              >
                <Icon name="frameForward" size={18} />
              </button>
              <span className="transport__time tabular">
                {secs(time)} / {secs(duration)} {t.units.sec}
                {frameSec !== null && (
                  <span className="muted"> · {l.frame(Math.round(time / frameSec))}</span>
                )}
              </span>
              <div className="transport__speed">
                <Segmented
                  label={l.speed}
                  hideLabel
                  value={speed}
                  options={SPEEDS.map((s) => ({ value: s, label: `${s}×` }))}
                  onChange={setSpeed}
                />
              </div>
            </div>

            <div className="mark-pad" role="group" aria-label={l.padLabel}>
              {[1, 2, 3, 4, 5, 6, null].map((n) => (
                <button
                  key={n ?? 'x'}
                  type="button"
                  className={`mark-pad__btn mark-pad__btn--${n === null ? 'any' : n % 2 ? 'lead' : 'rear'}`}
                  disabled={!video}
                  aria-label={
                    n === null ? l.anyPunch : `${n} · ${labelName({ t: 0, number: n, sure: true })}`
                  }
                  title={n === null ? l.anyPunch : undefined}
                  onClick={(e) => {
                    mark(n, !(e.shiftKey || unsureNext));
                    setUnsureNext(false);
                  }}
                >
                  {n ?? 'X'}
                </button>
              ))}
              <button
                type="button"
                className="btn btn--secondary btn--sm mark-pad__unsure"
                aria-pressed={unsureNext}
                disabled={!video}
                onClick={() => {
                  setUnsureNext((u) => !u);
                }}
              >
                {l.unsureNext}
              </button>
            </div>

            <div className="timeline">
              <TrackRow name={l.labelsTrack}>
                <div
                  className="timeline__track"
                  aria-hidden="true"
                  onPointerDown={scrub}
                  onPointerMove={scrub}
                >
                  {labels.map((x) => (
                    <span
                      key={x.t}
                      className={[
                        'tl-mark',
                        `tl-mark--${labelRole(x) ?? 'any'}`,
                        x.sure ? '' : 'tl-mark--unsure',
                        missed.has(x) ? 'tl-mark--missed' : '',
                      ].join(' ')}
                      style={{ left: pct(x.t) }}
                    />
                  ))}
                  <Playhead progress={progress} />
                </div>
              </TrackRow>
              {run && (
                <TrackRow name={l.detectorTrack}>
                  <div
                    className="timeline__track"
                    aria-hidden="true"
                    onPointerDown={scrub}
                    onPointerMove={scrub}
                  >
                    {run.detections.map((d) => (
                      <span
                        key={d.t}
                        className={`tl-mark ${extra.has(d) ? 'tl-mark--extra' : 'tl-mark--hit'}`}
                        style={{ left: pct(d.t) }}
                      />
                    ))}
                    <Playhead progress={progress} />
                  </div>
                </TrackRow>
              )}
              <div className="timeline__legend">
                <span className="legend__item">
                  <span className="tl-key tl-key--lead" aria-hidden="true" />
                  {t.punch.role('lead')}
                </span>
                <span className="legend__item">
                  <span className="tl-key tl-key--rear" aria-hidden="true" />
                  {t.punch.role('rear')}
                </span>
                <span className="legend__item">
                  <span className="tl-key tl-key--any" aria-hidden="true" />
                  {l.handUnknown}
                </span>
                <span className="legend__item">
                  <span className="tl-key tl-key--unsure" aria-hidden="true" />
                  {l.unsure}
                </span>
                {run && (
                  <>
                    <span className="legend__item">
                      <span className="tl-key tl-key--missed" aria-hidden="true" />
                      {l.legendMissed}
                    </span>
                    <span className="legend__item">
                      <span className="tl-key tl-key--extra" aria-hidden="true" />
                      {l.legendExtra}
                    </span>
                  </>
                )}
              </div>
            </div>
            <p className="panel__hint">{l.tip}</p>
          </section>

          <aside className="labeler__side">
            <section className="card">
              <div className="labeler__counts">
                <div>
                  <div className="labeler__count tabular">{sureCount}</div>
                  <div className="muted">{l.sureCount(sureCount)}</div>
                </div>
                <div>
                  <div className="labeler__count labeler__count--muted tabular">
                    {labels.length - sureCount}
                  </div>
                  <div className="muted">{l.unsureCount(labels.length - sureCount)}</div>
                </div>
              </div>
              {scored && (
                <p className="labeler__vs">
                  {l.vsDetector(scored.tp, scored.tp + scored.fn, scored.fp)}
                </p>
              )}
            </section>

            <section className="card labeler__keys">
              <h2 className="card__title">{l.keysTitle}</h2>
              <dl className="keys">
                {l.keys.map((k) => (
                  <div key={k.key} className="keys__row">
                    <dt>
                      <kbd className="key">{k.key}</kbd>
                    </dt>
                    <dd>{k.text}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="card card--flush labeler__list">
              <div className="labeler__list-head">
                <h2 className="card__title">{l.listTitle}</h2>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={l.undo}
                  title={`${l.undo} (Ctrl+Z)`}
                  disabled={undoDepth === 0}
                  onClick={undo}
                >
                  <Icon name="undo" size={16} />
                </button>
              </div>
              {labels.length === 0 ? (
                <p className="card__empty labeler__list-empty">{l.listEmpty}</p>
              ) : (
                <ol className="label-list">
                  {labels.map((x) => (
                    <li
                      key={x.t}
                      className="label-list__row"
                      aria-current={x === currentLabel ? 'true' : undefined}
                    >
                      <button
                        type="button"
                        className="label-list__time tabular"
                        onClick={() => {
                          videoRef.current?.pause();
                          seek(x.t);
                        }}
                      >
                        {secs(x.t)}
                      </button>
                      <LabelChip label={x} />
                      <span className="label-list__name">
                        {labelName(x)}
                        {!x.sure && <span className="badge">{l.unsure}</span>}
                        {missed.has(x) && (
                          <span className="badge badge--warning">{l.legendMissed}</span>
                        )}
                      </span>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={l.removeLabel(`${secs(x.t)} ${t.units.sec}`)}
                        title={l.remove}
                        onClick={() => {
                          commit(
                            labels.filter((y) => y !== x),
                            l.removed(`${secs(x.t)} ${t.units.sec}`),
                          );
                        }}
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </aside>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPickFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importFile(f);
          e.target.value = '';
        }}
      />
    </article>
  );
}

/** Moves with transform only; the outer layer clips it to the track. */
function Playhead({ progress }: { progress: number }) {
  return (
    <span className="tl-playhead" aria-hidden="true">
      <span style={{ transform: `translateX(${progress * 100}%)` }} />
    </span>
  );
}

function TrackRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="timeline__row">
      <span className="timeline__name">{name}</span>
      {children}
    </div>
  );
}

/** The punch number in its hand colour, "?" when the hand is unknown; hollow when unsure. */
function LabelChip({ label }: { label: PunchLabel }) {
  const role = labelRole(label);
  return (
    <span
      className={`combo-code__num label-chip label-chip--${role ?? 'any'}${label.sure ? '' : ' label-chip--unsure'}`}
    >
      {label.number ?? '?'}
    </span>
  );
}
