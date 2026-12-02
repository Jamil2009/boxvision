import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { drawScene, type Flash } from '../app/draw';
import { analyzerConfigFor, type Settings } from '../app/settings';
import { roleOf } from '../core/analyzer';
import {
  frameAt,
  nextPunchIndex,
  prevPunchIndex,
  punchAt,
  unpackLandmarks,
  type TrackFrame,
} from '../core/replay';
import type { GuardDropEvent, PunchEvent } from '../core/types';
import { useI18n } from '../i18n/context';
import { dec } from '../i18n/number';
import { Segmented } from './controls';
import { formatClock } from './format';
import { Icon } from './Icon';
import { useFocusOnMount } from './useFocusOnMount';

export interface ReviewSource {
  /** The round's video (analysed file or camera recording); null: skeleton only. */
  url: string | null;
  track: TrackFrame[];
  mirror: boolean;
  punches: readonly PunchEvent[];
  drops: readonly GuardDropEvent[];
  durationMs: number;
  settings: Settings;
}

interface ReviewProps {
  source: ReviewSource;
  onBack: () => void;
}

const SPEEDS = [0.25, 0.5, 1] as const;
type Speed = (typeof SPEEDS)[number];
/** "Show me that punch": from a little before it to a little after, in slow motion, ms. */
const LEAD_IN_MS = 700;
const FOLLOW_MS = 300;

/**
 * Video review: the round played back at any speed with the skeleton the model saw and each
 * punch flashing on the glove that threw it. Step from punch to punch: each one replays in
 * slow motion, like a coach's breakdown.
 */
export function Review({ source, onBack }: ReviewProps) {
  const { t, locale } = useI18n();
  const r = t.review;
  const titleRef = useFocusOnMount<HTMLHeadingElement>();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const clockRef = useRef({ t: 0, playing: false, last: 0 });
  const stopAtRef = useRef<number | null>(null);
  /** The described punch, for the draw loop (which runs outside React's render). */
  const currentRef = useRef(-1);
  /** What the canvas shows now; an unchanged paused frame isn't drawn again. */
  const drawnRef = useRef('');
  /** The punch chosen with ← →: it stays the one described while its slow-motion runs. */
  const [focus, setFocus] = useState<number | null>(null);

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(0.5);
  const [aspect, setAspect] = useState(16 / 9);

  const { punches, drops, track, mirror, url } = source;
  const duration = Math.max(source.durationMs, track[track.length - 1]?.t ?? 0, 1);
  const times = useMemo(() => punches.map((p) => p.t), [punches]);
  const roleBySide = useMemo(
    () => ({
      left: roleOf('left', source.settings.stance),
      right: roleOf('right', source.settings.stance),
    }),
    [source.settings.stance],
  );
  const guardLineRatio = analyzerConfigFor(source.settings).guardLineRatio;

  /** Current position, ms: the video's clock, or our own when there's no video. */
  const now = (): number => {
    const v = videoRef.current;
    return url && v ? v.currentTime * 1000 : clockRef.current.t;
  };

  const seek = (to: number): void => {
    const clamped = Math.min(Math.max(to, 0), duration);
    const v = videoRef.current;
    if (url && v) v.currentTime = clamped / 1000;
    clockRef.current.t = clamped;
    setTime(clamped);
  };

  const setPlay = (on: boolean): void => {
    const v = videoRef.current;
    if (url && v) {
      if (on) void v.play();
      else v.pause();
    } else {
      clockRef.current.playing = on;
      clockRef.current.last = performance.now();
      setPlaying(on);
    }
  };

  const togglePlay = (): void => {
    stopAtRef.current = null;
    setPlay(!playing);
  };

  /** Jumps to a punch and replays it in slow motion, then pauses on it. */
  const showPunch = (i: number): void => {
    const p = punches[i];
    if (!p) return;
    setFocus(i);
    setSpeed(0.25);
    seek(p.t - LEAD_IN_MS);
    stopAtRef.current = p.t + FOLLOW_MS;
    setPlay(true);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.defaultPlaybackRate = speed;
      v.playbackRate = speed;
    }
  }, [speed]);

  // Draw loop: follows the playhead every frame, draws the skeleton and the punch flashes.
  const draw = useEffectEvent(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const c = clockRef.current;
    if (!url && c.playing) {
      const wall = performance.now();
      c.t = Math.min(duration, c.t + (wall - c.last) * speed);
      c.last = wall;
      if (c.t >= duration) setPlay(false);
    }
    const cur = now();
    if (stopAtRef.current !== null && cur >= stopAtRef.current) {
      stopAtRef.current = null;
      setPlay(false);
    }
    setTime(cur);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const key = `${cur}|${w}|${h}|${currentRef.current}`;
    if (key === drawnRef.current) return;
    drawnRef.current = key;
    const frame = frameAt(track, cur);
    // Only the punch being described flashes: two labels at two close gloves overlap, and
    // the card below already names it.
    const shownIndex = currentRef.current;
    const flashes: Flash[] = punches
      .filter((p, i) => i === shownIndex && cur >= p.t && cur - p.t < 900)
      .map((p) => ({
        side: p.side,
        role: p.role,
        at: p.t,
        label: `${t.punch.name(p.role, p.kind)} · ${dec(p.peakSpeed, 1, locale)} ${t.units.mps}`,
      }));
    drawScene(ctx, w, h, {
      image: frame ? unpackLandmarks(frame.pts) : null,
      roleBySide,
      guardDown: { left: false, right: false },
      guardLineRatio,
      flashes,
      now: cur,
      demo: !url,
      mirror,
    });
  });

  useEffect(() => {
    let raf = 0;
    const loop = (): void => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, []);

  // The chosen punch while the playhead is within its replay window; otherwise the nearest.
  const focused = focus !== null ? punches[focus] : undefined;
  const inFocus =
    focused !== undefined && time >= focused.t - LEAD_IN_MS && time <= focused.t + FOLLOW_MS + 150;
  const current = inFocus && focus !== null ? focus : punchAt(times, time);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  /**
   * The punch one step away. While a punch is selected, its neighbour by number: in a fast
   * combination the next punch can land inside the selected one's slow-motion window, and
   * searching from the playhead would skip it.
   */
  const stepIndex = (dir: 1 | -1, at: number): number => {
    if (inFocus && focus !== null) {
      const i = focus + dir;
      return i >= 0 && i < punches.length ? i : -1;
    }
    return dir > 0 ? nextPunchIndex(times, at) : prevPunchIndex(times, at);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('select, textarea, button, [contenteditable="true"]')) return;
    if (target instanceof HTMLInputElement && target.type !== 'radio') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) togglePlay();
    } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) {
        stopAtRef.current = null;
        seek(now() + (e.code === 'ArrowRight' ? 1000 : -1000));
      } else {
        const i = stepIndex(e.code === 'ArrowRight' ? 1 : -1, now());
        if (i >= 0) showPunch(i);
      }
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

  const shown = current >= 0 ? punches[current] : undefined;
  const nearDrop = drops.find((d) => time >= d.t && time - d.t < 1200);
  const pct = (ms: number): string => `${(ms / duration) * 100}%`;

  const scrub = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === 'mouse' && e.buttons !== 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    stopAtRef.current = null;
    setFocus(null);
    seek(((e.clientX - rect.left) / rect.width) * duration);
  };

  return (
    <article className="report review" aria-labelledby="review-title">
      <header className="report__head">
        <div>
          <h1 id="review-title" className="report__title" ref={titleRef} tabIndex={-1}>
            {r.title}
          </h1>
          <p className="report__meta">{r.subtitle(punches.length, formatClock(duration))}</p>
        </div>
        <div className="report__actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={onBack}>
            {r.back}
          </button>
        </div>
      </header>

      <section className="card review__player">
        <div className="review__screen" style={{ aspectRatio: String(aspect) }}>
          {url && (
            <video
              ref={videoRef}
              src={url}
              className={mirror ? 'review__video review__video--mirror' : 'review__video'}
              muted
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0) setAspect(v.videoWidth / v.videoHeight);
                v.playbackRate = speed;
              }}
              onPlay={() => {
                setPlaying(true);
              }}
              onPause={() => {
                setPlaying(false);
              }}
              onClick={togglePlay}
            />
          )}
          <canvas ref={canvasRef} className="review__canvas" aria-hidden="true" />
          {shown && (
            <div className="review__callout" aria-live="polite">
              <span className={`swatch swatch--${shown.role}`} aria-hidden="true" />
              <strong>{t.punch.name(shown.role, shown.kind)}</strong>
              <span className="tabular">
                {dec(shown.peakSpeed, 1, locale)} {t.units.mps}
              </span>
              <span className="muted">{r.punchOf(current + 1, punches.length)}</span>
            </div>
          )}
          {nearDrop && (
            <div className="review__drop" role="status">
              <Icon name="alert" size={16} />
              {t.stage.handsUp(t.punch.hand(nearDrop.role))}
            </div>
          )}
        </div>
        {!url && <p className="panel__hint">{r.noVideo}</p>}

        <div className="transport">
          <button
            type="button"
            className="icon-btn"
            aria-label={r.prevPunch}
            title={`${r.prevPunch} (←)`}
            disabled={stepIndex(-1, time) < 0}
            onClick={() => {
              showPunch(stepIndex(-1, now()));
            }}
          >
            <Icon name="frameBack" size={18} />
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm transport__play"
            onClick={togglePlay}
          >
            <Icon name={playing ? 'pause' : 'play'} size={16} />
            {playing ? t.labeler.pause : t.labeler.play}
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={r.nextPunch}
            title={`${r.nextPunch} (→)`}
            disabled={stepIndex(1, time) < 0}
            onClick={() => {
              showPunch(stepIndex(1, now()));
            }}
          >
            <Icon name="frameForward" size={18} />
          </button>
          <span className="transport__time tabular">
            {formatClock(time)} / {formatClock(duration)}
          </span>
          <div className="transport__speed">
            <Segmented
              label={t.labeler.speed}
              hideLabel
              value={speed}
              options={SPEEDS.map((s) => ({
                value: s,
                label: `${dec(s, s === 1 ? 0 : 2, locale)}×`,
              }))}
              onChange={setSpeed}
            />
          </div>
        </div>

        <div
          className="timeline__track review__timeline"
          aria-hidden="true"
          onPointerDown={scrub}
          onPointerMove={scrub}
        >
          {drops.map((d) => (
            <span key={`d${d.id}`} className="tl-mark tl-mark--extra" style={{ left: pct(d.t) }} />
          ))}
          {punches.map((p, i) => (
            <span
              key={p.id}
              className={`tl-mark tl-mark--${p.role}${i === current ? ' tl-mark--missed' : ''}`}
              style={{ left: pct(p.t) }}
            />
          ))}
          <span className="tl-playhead">
            <span style={{ transform: `translateX(${(time / duration) * 100}%)` }} />
          </span>
        </div>
        <div className="timeline__legend review__legend">
          <span className="legend__item">
            <span className="tl-key tl-key--lead" aria-hidden="true" />
            {t.punch.role('lead')}
          </span>
          <span className="legend__item">
            <span className="tl-key tl-key--rear" aria-hidden="true" />
            {t.punch.role('rear')}
          </span>
          <span className="legend__item">
            <span className="tl-key tl-key--extra" aria-hidden="true" />
            {r.drop}
          </span>
          <span className="review__keys">{r.keys}</span>
        </div>
      </section>
    </article>
  );
}
