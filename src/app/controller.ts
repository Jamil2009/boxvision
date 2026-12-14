import { roleOf, SessionAnalyzer, type TrackingQuality, RELEASE_DELAY_MS } from '../core/analyzer';
import {
  answerWindowMs,
  DrillScheduler,
  scoreCallout,
  type Callout,
  type CalloutResult,
} from '../core/drill';
import { createSyntheticRoutine, type SyntheticRoutine } from '../core/synthetic';
import type {
  ArmReading,
  GuardDropEvent,
  HandRole,
  PoseFrame,
  PunchEvent,
  Side,
} from '../core/types';
import type { PoseEngine } from '../pose/poseEngine';
import { packLandmarks, type TrackFrame } from '../core/replay';
import { AudioCues, type Announcement, type VoiceConfig } from './audioCues';
import { drawScene, type Flash } from './draw';
import { analyzerConfigFor, type Settings } from './settings';
import { WARNING_SEC } from '../core/workout';

export type SourceKind = 'camera' | 'file' | 'demo';
export type Phase = 'idle' | 'running';
export type EngineStatus =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready'; delegate: 'GPU' | 'CPU' }
  | { state: 'error'; message: string };

export interface Snapshot {
  phase: Phase;
  elapsedMs: number;
  punches: readonly PunchEvent[];
  drops: readonly GuardDropEvent[];
  arms: Record<Side, ArmReading>;
  /** True when a person is currently detected in the frame. */
  tracking: boolean;
  /** How well the athlete is framed; drives the framing hint in the HUD. */
  quality: TrackingQuality;
  /** Hand whose guard is down right now, if any. */
  guardDown: HandRole | null;
  /** 0–1 while a video file is being analysed, otherwise null. */
  progress: number | null;
  /** Coach drill state, when the drill is running. */
  coach: CoachState | null;
}

export interface CoachState {
  /** The combination waiting for an answer. */
  active: Callout | null;
  /** The last scored answer, shown briefly. */
  last: CalloutResult | null;
}

export interface RoundResult {
  source: SourceKind;
  startedAt: Date;
  durationMs: number;
  punches: PunchEvent[];
  drops: GuardDropEvent[];
  settings: Settings;
  /** Video frames the browser skipped while analysing a file. */
  droppedFrames: number;
  /** Scored coach callouts, or null when the drill was off. */
  drill: CalloutResult[] | null;
  /** The analysed video, so its hand labels can be found; null for camera and demo. */
  video: VideoIdentity | null;
  /** What the video review needs; null for the demo and for failed analyses. */
  replay: RoundReplay | null;
  /**
   * 'time': the round ran its full length (or the video/demo ended); 'user': stopped early;
   * 'error': pose detection failed mid-analysis, so the numbers are incomplete.
   */
  endedBy: 'time' | 'user' | 'error';
}

export interface RoundReplay {
  /** The pose in every analysed frame, time from the round start. */
  track: TrackFrame[];
  /** The camera round's own recording (kept in memory only), or null for a video file. */
  recording: Promise<Blob | null> | null;
  /** The recording shows the athlete as the live view did (mirrored or not). */
  mirror: boolean;
}

/** Recording bitrate: about 35 MB for a three-minute round, in memory only. */
const RECORDING_BPS = 1_500_000;

function pickRecordingType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) =>
    MediaRecorder.isTypeSupported(t),
  );
}

export interface VideoIdentity {
  name: string;
  sizeBytes: number | null;
  durationSec: number;
}

export interface ControllerCallbacks {
  onSnapshot: (s: Snapshot) => void;
  onEngineStatus: (s: EngineStatus) => void;
  onRoundEnd: (r: RoundResult) => void;
  /** Width / height of the current source, so the stage can match it. */
  onAspect: (aspect: number) => void;
}

/** requestVideoFrameCallback is typed as always present, but older Firefox lacks it. */
const supportsFrameCallback = (v: HTMLVideoElement): boolean =>
  'requestVideoFrameCallback' in (v as object);

/** Thrown when a source finishes loading after another one was chosen; the UI ignores it. */
export const SOURCE_CHANGED = 'source-changed';

/** Error message code for an unplayable video; the UI translates it. */
export const VIDEO_FORMAT_ERROR = 'video-format-unsupported';

const SNAPSHOT_INTERVAL_MS = 100;
/** File analysis speed: slow enough for every frame to be analysed, halved on drops. */
const FILE_PLAYBACK_RATE = 0.25;
const MIN_FILE_PLAYBACK_RATE = 1 / 16;
const DEMO_ASPECT = 16 / 9;
/** First coach callout comes after this, so the athlete can settle into stance, ms. */
const DRILL_START_MS = 3000;
/** How long a scored answer stays on screen, ms. */
const DRILL_RESULT_MS = 1800;
const IDLE_ARMS: Record<Side, ArmReading> = {
  left: { extension: 0, speed: 0, guardDown: false, tracked: false },
  right: { extension: 0, speed: 0, guardDown: false, tracked: false },
};

/**
 * Owns the real-time loop: pulls frames from the camera, a video file or the synthetic demo,
 * runs pose estimation and analysis, draws the overlay, and reports throttled snapshots to
 * React. Kept outside React so 60 fps work never triggers re-renders.
 */
export class AnalysisController {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly analyzer: SessionAnalyzer;
  private readonly audio = new AudioCues();
  private readonly resizeObserver: ResizeObserver;

  private engine: PoseEngine | null = null;
  private enginePromise: Promise<PoseEngine> | null = null;
  private source: SourceKind | null = null;
  private stream: MediaStream | null = null;
  private objectUrl: string | null = null;
  private videoName: { name: string; sizeBytes: number | null } | null = null;
  private demo: SyntheticRoutine | null = null;
  private demoStartedAt = 0;

  private phase: Phase = 'idle';
  /** False while another view covers training: the camera stays on, the work pauses. */
  private visible = true;
  /** The current round's pose track and camera recording, for the video review. */
  private track: TrackFrame[] = [];
  private recorder: MediaRecorder | null = null;
  private recorded: Blob[] = [];
  /** The ten-second clapper has sounded in this round. */
  private warned = false;
  private roundStartClock = 0;
  private roundStartedAt = new Date();
  private punches: PunchEvent[] = [];
  private drops: GuardDropEvent[] = [];
  private arms: Record<Side, ArmReading> = IDLE_ARMS;
  private lastFrame: PoseFrame | null = null;
  private quality: TrackingQuality = 'none';
  private lastClock = 0;
  private flashes: Flash[] = [];
  private speedUnit = 'm/s';
  private voiceConfig: VoiceConfig | null = null;

  private drill: DrillScheduler | null = null;
  private activeCallout: Callout | null = null;
  private drillResults: CalloutResult[] = [];
  private lastDrillResult: { result: CalloutResult; at: number } | null = null;

  private rafId = 0;
  /** Bumped whenever the source changes, to retire stale video-frame callbacks. */
  private sourceEpoch = 0;
  /** Bumped to retire a previous requestVideoFrameCallback chain. */
  private frameWatchId = 0;
  private videoFrameReady = false;
  /** Presentation time (s) of the latest decoded video frame, from requestVideoFrameCallback. */
  private frameMediaTime: number | null = null;
  /** Identifies the current file-analysis run, to retire callbacks of earlier runs. */
  private fileRunId = 0;
  /** True while a file is analysed via the render loop (no requestVideoFrameCallback). */
  private fileFallbackLoop = false;
  /** Frames the browser skipped during file analysis; reported so results can be trusted. */
  private droppedFrames = 0;
  /** Length of the file being analysed, ms; drives the progress bar. */
  private fileDurationMs = 0;
  private lastVideoTime = -1;
  private lastSnapshotAt = 0;
  private disposed = false;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly canvas: HTMLCanvasElement,
    private settings: Settings,
    private readonly callbacks: ControllerCallbacks,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.analyzer = new SessionAnalyzer(analyzerConfigFor(settings));
    this.resizeObserver = new ResizeObserver(() => {
      this.syncCanvasSize();
    });
    this.resizeObserver.observe(canvas);
    this.video.addEventListener('ended', this.handleVideoEnded);
    this.rafId = requestAnimationFrame(this.tick);
  }

  // ── Settings ────────────────────────────────────────────────────────────────

  updateSettings(settings: Settings): void {
    if (this.voiceConfig && settings.voiceName !== this.settings.voiceName) {
      this.audio.setVoice(this.voiceConfig, settings.voiceName);
    }
    const modelChanged = settings.model !== this.settings.model;
    this.settings = settings;
    this.analyzer.setConfig(analyzerConfigFor(settings));
    if (modelChanged && this.engine) {
      this.engine.close();
      this.engine = null;
      this.enginePromise = null;
      if (this.source === 'camera' || this.source === 'file') void this.ensureEngine();
    }
  }

  /** Dev only: lets the coach run on the demo or a video so its UI can be tested. */
  private coachOnAnySource = false;
  enableCoachOnAnySource(): void {
    this.coachOnAnySource = true;
  }

  /** Language for spoken cues and the unit shown on punch flashes. */
  setLocaleVoice(voice: VoiceConfig, speedUnit: string): void {
    this.voiceConfig = voice;
    this.audio.setVoice(voice, this.settings.voiceName);
    this.speedUnit = speedUnit;
  }

  /** Speaks a sample with the current voice (from a click, so audio is allowed). */
  /** Coach announcements for the workout clock (rest, next round), when cues are on. */
  announce(a: Announcement, delaySec = 0): void {
    if (!this.settings.bell) return;
    this.audio.unlock();
    this.audio.announce(a, delaySec);
  }

  previewVoice(text: string): void {
    this.audio.preview(text);
  }

  // ── Sources ─────────────────────────────────────────────────────────────────

  async useCamera(): Promise<void> {
    this.detachSource();
    this.source = 'camera';
    const epoch = this.sourceEpoch;
    const enginePromise = this.ensureEngine();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 60 },
      },
    });
    // Another source was chosen (or × pressed) while the permission prompt was open: release
    // the camera at once, so its light doesn't stay on with nothing using it.
    if (epoch !== this.sourceEpoch || this.disposed) {
      stream.getTracks().forEach((t) => {
        t.stop();
      });
      throw new Error(SOURCE_CHANGED);
    }
    this.stream = stream;
    this.video.srcObject = this.stream;
    this.video.playbackRate = 1;
    await this.video.play();
    this.reportVideoAspect();
    this.watchVideoFrames();
    await enginePromise;
  }

  async useFile(file: File): Promise<void> {
    this.detachSource();
    this.objectUrl = URL.createObjectURL(file);
    this.videoName = { name: file.name, sizeBytes: file.size };
    await this.loadVideo(this.objectUrl);
  }

  /** Loads a same-origin video by URL (used by the dev-only `?video=` parameter). */
  async useVideoUrl(url: string): Promise<void> {
    this.detachSource();
    this.videoName = { name: url.split('/').pop() ?? url, sizeBytes: null };
    await this.loadVideo(url);
  }

  private async loadVideo(src: string): Promise<void> {
    if (this.disposed) return;
    this.source = 'file';
    const enginePromise = this.ensureEngine();
    this.video.src = src;
    await new Promise<void>((resolve, reject) => {
      this.video.onloadeddata = () => {
        resolve();
      };
      this.video.onerror = () => {
        reject(new Error(VIDEO_FORMAT_ERROR));
      };
    });
    this.reportVideoAspect();
    this.watchVideoFrames();
    await enginePromise;
  }

  /**
   * Analyses a video file at reduced speed, running pose detection inside
   * requestVideoFrameCallback so each presented frame is processed once and stamped with its
   * own media time. When the browser skips frames (a busy or throttled page), playback slows
   * down further and the report states how many were skipped. Seeking frame by frame would be
   * exact, but phone videos have sparse keyframes and each seek re-decodes from the last one:
   * about 1 frame per second. Exact decoding via WebCodecs is on the roadmap.
   */
  private async analyzeFile(epoch: number): Promise<void> {
    const v = this.video;
    const engine = this.engine;
    if (!engine) return;
    this.fileDurationMs = v.duration * 1000;
    // Each analysis run owns its callback chain. A callback left pending by a finished run
    // must not feed frames into the next one: the analyser would see every frame twice.
    const run = ++this.fileRunId;
    const current = (): boolean =>
      !this.disposed && epoch === this.sourceEpoch && run === this.fileRunId;
    const alive = (): boolean => current() && this.phase === 'running';

    // Browsers without requestVideoFrameCallback fall back to the render loop (nextFrame).
    if (!supportsFrameCallback(v)) {
      this.fileFallbackLoop = true;
      v.currentTime = 0;
      v.playbackRate = FILE_PLAYBACK_RATE;
      return v.play();
    }

    // Same file + fresh tracker + media-time timestamps = the same result every time.
    // Warm the fresh model on the first frame before playback, or the opening is lost.
    if (v.currentTime !== 0) {
      await new Promise<void>((resolve) => {
        v.addEventListener(
          'seeked',
          () => {
            resolve();
          },
          { once: true },
        );
        v.currentTime = 0;
      });
    }
    await engine.reset(v);
    if (!alive()) return;
    const timelineBase = engine.beginTimeline();
    return new Promise<void>((resolve) => {
      let rate = FILE_PLAYBACK_RATE;
      let lastPresented: number | null = null;
      let finished = false;
      const finish = (reason: 'time' | 'error' = 'time'): void => {
        if (finished) return;
        finished = true;
        v.removeEventListener('ended', onEnded);
        document.removeEventListener('visibilitychange', onVisibility);
        if (current()) {
          v.pause();
          v.playbackRate = 1;
          this.stopRound(reason);
        }
        resolve();
      };
      const onEnded = (): void => {
        finish();
      };
      // Browsers throttle hidden tabs hard (measured: 9 % of frames skipped). Pause while
      // hidden and resume on return, so switching tabs never costs accuracy.
      const onVisibility = (): void => {
        if (!alive()) return;
        if (document.hidden) v.pause();
        else v.play().catch(finish);
      };
      const onFrame = (_now: number, meta: VideoFrameCallbackMetadata): void => {
        if (!current()) return; // a newer run or source took over; let this chain die
        if (!alive()) {
          finish();
          return;
        }
        if (lastPresented !== null && meta.presentedFrames - lastPresented > 1) {
          this.droppedFrames += meta.presentedFrames - lastPresented - 1;
          if (rate > MIN_FILE_PLAYBACK_RATE) {
            rate /= 2;
            v.playbackRate = rate;
          }
        }
        lastPresented = meta.presentedFrames;
        try {
          const clock = meta.mediaTime * 1000;
          this.lastClock = clock;
          const frame = engine.detect(v, clock, timelineBase + clock);
          if (frame) {
            this.process(frame);
          } else {
            this.lastFrame = null;
            this.arms = IDLE_ARMS;
            this.quality = 'none';
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          // Drop the failed engine so "Try again" builds a fresh one instead of reusing it.
          this.engine?.close();
          this.engine = null;
          this.enginePromise = null;
          this.callbacks.onEngineStatus({
            state: 'error',
            message: `Analysis stopped: ${message}`,
          });
          finish('error');
          return;
        }
        v.requestVideoFrameCallback(onFrame);
      };
      v.addEventListener('ended', onEnded);
      document.addEventListener('visibilitychange', onVisibility);
      v.currentTime = 0;
      v.playbackRate = rate;
      v.requestVideoFrameCallback(onFrame);
      if (!document.hidden) v.play().catch(finish);
    });
  }

  useDemo(): void {
    this.detachSource();
    this.source = 'demo';
    this.demo = createSyntheticRoutine({ stance: this.settings.stance });
    this.demoStartedAt = performance.now();
    this.callbacks.onAspect(DEMO_ASPECT);
  }

  detachSource(): void {
    if (this.phase === 'running') this.stopRound();
    this.sourceEpoch++;
    this.frameWatchId++;
    this.stream?.getTracks().forEach((t) => {
      t.stop();
    });
    this.stream = null;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.srcObject = null;
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    this.videoName = null;
    this.demo = null;
    this.source = null;
    this.lastFrame = null;
    this.lastVideoTime = -1;
    this.frameMediaTime = null;
    this.flashes = [];
    this.arms = IDLE_ARMS;
    this.quality = 'none';
    this.analyzer.reset(true);
    this.emitSnapshot(true);
  }

  // ── Rounds ──────────────────────────────────────────────────────────────────

  async startRound(): Promise<void> {
    if (!this.source || this.phase === 'running') return;
    this.audio.unlock();
    this.punches = [];
    this.drops = [];
    this.flashes = [];
    this.analyzer.reset(true);
    this.roundStartedAt = new Date();
    this.drillResults = [];
    this.activeCallout = null;
    this.lastDrillResult = null;
    // The coach needs someone to answer: live camera only.
    this.drill =
      this.settings.coach && (this.source === 'camera' || this.coachOnAnySource)
        ? new DrillScheduler(
            this.settings.coachLevel,
            DRILL_START_MS,
            Date.now(),
            this.settings.coachCombos,
          )
        : null;

    if (this.source === 'file') {
      this.droppedFrames = 0;
      this.fileFallbackLoop = false;
      this.roundStartClock = 0;
      this.lastClock = 0;
      this.phase = 'running';
      this.emitSnapshot(true);
      await this.analyzeFile(this.sourceEpoch);
      return;
    } else if (this.source === 'demo') {
      this.demo = createSyntheticRoutine({ stance: this.settings.stance });
      this.demoStartedAt = performance.now();
      this.roundStartClock = 0;
    } else {
      this.roundStartClock = this.clock();
    }
    this.warned = false;
    this.track = [];
    this.startRecording();
    if (this.settings.bell) this.audio.bell(1);
    this.phase = 'running';
    this.emitSnapshot(true);
  }

  /**
   * The training view is shown or hidden (report, history, cover). Hidden and not in a round,
   * the loop skips pose detection and drawing: on a phone, detection is the battery's biggest
   * cost. The camera keeps streaming, so coming back is instant.
   */
  setVisible(visible: boolean): void {
    this.visible = visible;
  }

  isRunning(): boolean {
    return this.phase === 'running';
  }

  /** Plays a gym cue outside a round (the rest between rounds is timed by the UI). */
  cue(kind: 'bell' | 'clapper'): void {
    if (!this.settings.bell) return;
    this.audio.unlock();
    if (kind === 'bell') this.audio.bell(1);
    else this.audio.clapper();
  }

  /** Records a camera round for the review: in memory only, replaced by the next round. */
  private startRecording(): void {
    this.recorder = null;
    this.recorded = [];
    if (this.source !== 'camera' || !this.stream || !this.settings.recordRounds) return;
    const mimeType = pickRecordingType();
    if (!mimeType) return;
    try {
      const recorder = new MediaRecorder(this.stream, {
        mimeType,
        videoBitsPerSecond: RECORDING_BPS,
      });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) this.recorded.push(e.data);
      };
      recorder.start(1000);
      this.recorder = recorder;
    } catch {
      this.recorder = null; // not supported here: the review shows the skeleton only
    }
  }

  private stopRecording(): Promise<Blob | null> | null {
    const recorder = this.recorder;
    this.recorder = null;
    if (!recorder || recorder.state === 'inactive') return null;
    const chunks = this.recorded;
    return new Promise((resolve) => {
      recorder.onstop = () => {
        resolve(chunks.length > 0 ? new Blob(chunks, { type: recorder.mimeType }) : null);
      };
      recorder.onerror = () => {
        resolve(null);
      };
      recorder.stop();
    });
  }

  stopRound(endedBy: 'time' | 'user' | 'error' = 'user'): void {
    if (this.phase !== 'running' || !this.source) return;
    if (this.source !== 'file' && this.settings.bell && endedBy === 'time') this.audio.bell(3);
    const durationMs = Math.max(0, this.lastClock - this.roundStartClock);
    // Punches are held briefly to drop two-arm duplicates; collect the last ones.
    for (const p of this.analyzer.flush()) {
      this.punches.push({ ...p, t: p.t - this.roundStartClock });
    }
    this.phase = 'idle';
    if (this.source === 'file') {
      this.video.pause();
      this.video.playbackRate = 1;
      this.fileFallbackLoop = false;
    }
    this.callbacks.onRoundEnd({
      source: this.source,
      startedAt: this.roundStartedAt,
      durationMs,
      punches: [...this.punches],
      drops: [...this.drops],
      settings: this.settings,
      droppedFrames: this.source === 'file' ? this.droppedFrames : 0,
      drill: this.drill ? [...this.drillResults] : null,
      video:
        this.source === 'file' && this.videoName
          ? { ...this.videoName, durationSec: this.video.duration }
          : null,
      endedBy,
      replay:
        this.source === 'demo' || endedBy === 'error'
          ? null
          : {
              track: this.track,
              recording: this.stopRecording(),
              mirror: this.source === 'camera' && this.settings.mirror,
            },
    });
    if (this.recorder) void this.stopRecording();
    this.track = [];
    // A callout still waiting for its answer when the round stops is not scored.
    this.drill = null;
    this.activeCallout = null;
    this.emitSnapshot(true);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.video.removeEventListener('ended', this.handleVideoEnded);
    this.detachSource();
    this.engine?.close();
    this.audio.dispose();
  }

  // ── Loop ────────────────────────────────────────────────────────────────────

  private readonly tick = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    if (!this.visible && this.phase !== 'running') return;
    const now = performance.now();

    const frame = this.nextFrame();
    if (frame) this.process(frame);

    if (this.phase === 'running') {
      // A video file is always analysed to the end; the round length applies to live rounds.
      const limit = this.source === 'file' ? 0 : this.settings.roundLengthSec * 1000;
      const elapsed = this.lastClock - this.roundStartClock;
      const demoOver = this.source === 'demo' && this.demo && elapsed >= this.demo.durationMs;
      if ((limit > 0 && elapsed >= limit) || demoOver) {
        this.stopRound('time');
      } else {
        if (limit > 0 && !this.warned && limit - elapsed <= WARNING_SEC * 1000) {
          this.warned = true;
          if (this.settings.bell) {
            this.audio.clapper();
            this.audio.announce({ kind: 'tenSeconds' }, 0.4);
          }
        }
        this.updateDrill(elapsed, now);
      }
    }

    this.flashes = this.flashes.filter((f) => now - f.at < 1000);
    const { width, height } = this.canvas;
    drawScene(this.ctx, width, height, {
      image: this.lastFrame?.image ?? null,
      roleBySide: {
        left: roleOf('left', this.settings.stance),
        right: roleOf('right', this.settings.stance),
      },
      guardDown: { left: this.arms.left.guardDown, right: this.arms.right.guardDown },
      guardLineRatio: analyzerConfigFor(this.settings).guardLineRatio,
      flashes: this.flashes,
      now,
      demo: this.source === 'demo',
      mirror: this.source === 'camera' && this.settings.mirror,
    });

    this.emitSnapshot(false);
  };

  /** Returns a new pose frame if the source has produced one since the last tick. */
  private nextFrame(): PoseFrame | null {
    if (this.source === 'demo' && this.demo) {
      const t = performance.now() - this.demoStartedAt;
      // Before a round starts, the demo loops as a live preview.
      const clock = this.phase === 'running' ? t : t % this.demo.durationMs;
      this.lastClock = clock;
      return this.demo.frameAt(clock);
    }
    // While a file is being analysed, analyzeFile() feeds frames itself.
    if (this.source === 'file' && this.phase === 'running' && !this.fileFallbackLoop) return null;
    if ((this.source === 'camera' || this.source === 'file') && this.engine) {
      if (this.video.readyState < 2) return null;
      const hasNew = this.videoFrameReady || this.video.currentTime !== this.lastVideoTime;
      if (!hasNew) return null;
      this.videoFrameReady = false;
      this.lastVideoTime = this.video.currentTime;
      const clock = this.clock();
      this.lastClock = clock;
      const frame = this.engine.detect(this.video, clock);
      if (!frame) {
        this.lastFrame = null;
        this.arms = IDLE_ARMS;
        this.quality = 'none';
      }
      return frame;
    }
    return null;
  }

  private process(frame: PoseFrame): void {
    this.lastFrame = frame;
    const result = this.analyzer.push(frame);
    this.arms = result.arms;
    this.quality = result.quality;
    const running = this.phase === 'running';
    const now = performance.now();
    if (running && this.source !== 'demo') {
      this.track.push({ t: frame.t - this.roundStartClock, pts: packLandmarks(frame.image) });
    }

    for (const p of result.punches) {
      this.flashes.push({
        side: p.side,
        role: p.role,
        at: now,
        label: `${p.peakSpeed.toFixed(1)} ${this.speedUnit}`,
      });
      if (running) this.punches.push({ ...p, t: p.t - this.roundStartClock });
    }
    for (const d of result.guardDrops) {
      if (!running) continue;
      this.drops.push({ ...d, t: d.t - this.roundStartClock });
      if (this.settings.audioCues) this.audio.handsUp();
    }
    if (result.punches.length > 0 || (running && result.guardDrops.length > 0))
      this.emitSnapshot(true);
  }

  /** Calls the next combination when due, and scores the current one once its window closes. */
  private updateDrill(elapsed: number, now: number): void {
    if (!this.drill) return;
    const active = this.activeCallout;
    if (active) {
      // Punches reach this.punches RELEASE_DELAY_MS after their peak; score once the last
      // punch of the answer window can have arrived, or a late answer would be cut off.
      const settled = active.t + answerWindowMs(active.combo) + RELEASE_DELAY_MS + 50;
      if (elapsed < settled) return;
      const result = scoreCallout(active, this.punches);
      this.drillResults.push(result);
      this.lastDrillResult = { result, at: now };
      this.activeCallout = null;
      this.emitSnapshot(true);
      return;
    }
    const callout = this.drill.poll(elapsed);
    if (callout) {
      this.activeCallout = callout;
      this.lastDrillResult = null;
      this.audio.callCombo(callout.combo);
      this.emitSnapshot(true);
    }
  }

  private clock(): number {
    if (this.source === 'file') return (this.frameMediaTime ?? this.video.currentTime) * 1000;
    return performance.now();
  }

  private emitSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastSnapshotAt < SNAPSHOT_INTERVAL_MS) return;
    this.lastSnapshotAt = now;
    const down: HandRole | null = this.arms.left.guardDown
      ? roleOf('left', this.settings.stance)
      : this.arms.right.guardDown
        ? roleOf('right', this.settings.stance)
        : null;
    this.callbacks.onSnapshot({
      phase: this.phase,
      elapsedMs: this.phase === 'running' ? Math.max(0, this.lastClock - this.roundStartClock) : 0,
      punches: [...this.punches],
      drops: [...this.drops],
      arms: this.arms,
      tracking: this.lastFrame !== null,
      quality: this.quality,
      guardDown: down,
      progress:
        this.source === 'file' && this.phase === 'running' && this.fileDurationMs > 0
          ? Math.min(1, this.lastClock / this.fileDurationMs)
          : null,
      coach:
        this.drill && this.phase === 'running'
          ? {
              active: this.activeCallout,
              last:
                this.lastDrillResult && now - this.lastDrillResult.at < DRILL_RESULT_MS
                  ? this.lastDrillResult.result
                  : null,
            }
          : null,
    });
  }

  /**
   * Flags each decoded video frame so detection runs once per real frame, not once per
   * display refresh. Browsers without requestVideoFrameCallback fall back to comparing
   * `currentTime` in the render loop.
   */
  private watchVideoFrames(): void {
    if (!supportsFrameCallback(this.video)) return;
    const watch = ++this.frameWatchId;
    const onFrame = (_now: number, meta: VideoFrameCallbackMetadata): void => {
      if (this.disposed || watch !== this.frameWatchId) return;
      this.videoFrameReady = true;
      // The frame's own presentation time. `video.currentTime` read later in the render
      // loop drifts by up to a display refresh, which turns into speed noise.
      this.frameMediaTime = meta.mediaTime;
      this.video.requestVideoFrameCallback(onFrame);
    };
    this.video.requestVideoFrameCallback(onFrame);
  }

  private reportVideoAspect(): void {
    const { videoWidth, videoHeight } = this.video;
    if (videoWidth > 0 && videoHeight > 0) this.callbacks.onAspect(videoWidth / videoHeight);
  }

  private async ensureEngine(): Promise<PoseEngine> {
    if (this.engine) return this.engine;
    if (!this.enginePromise) {
      this.callbacks.onEngineStatus({ state: 'loading' });
      const variant = this.settings.model;
      // MediaPipe is loaded on first use: the start screen, demo and history don't need it.
      this.enginePromise = import('../pose/poseEngine')
        .then(({ PoseEngine }) => PoseEngine.create(variant))
        .then(
          (engine): PoseEngine | Promise<PoseEngine> => {
            if (this.disposed) {
              engine.close();
              return engine;
            }
            // The model was changed in settings while this one was loading: load that one.
            if (variant !== this.settings.model) {
              engine.close();
              this.enginePromise = null;
              return this.ensureEngine();
            }
            this.engine = engine;
            this.callbacks.onEngineStatus({ state: 'ready', delegate: engine.delegate });
            return engine;
          },
          (err: unknown) => {
            this.enginePromise = null;
            const message = err instanceof Error ? err.message : String(err);
            this.callbacks.onEngineStatus({ state: 'error', message });
            throw err;
          },
        );
    }
    return this.enginePromise;
  }

  private syncCanvasSize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private readonly handleVideoEnded = (): void => {
    if (this.source === 'file') this.stopRound('time');
  };
}
