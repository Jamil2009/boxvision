import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnalysisController,
  VIDEO_FORMAT_ERROR,
  type EngineStatus,
  type RoundResult,
  type Snapshot,
  type SourceKind,
} from '../app/controller';
import type { VoiceConfig } from '../app/audioCues';
import { isGuideDismissed } from '../app/guideStorage';
import { hasSeenHome, markHomeSeen } from '../app/homeStorage';
import { useWakeLock } from '../app/useWakeLock';
import { clearHistory, deleteRound, loadHistory, saveRound } from '../app/historyStore';
import { deleteAssessment, loadAssessments, saveAssessment } from '../app/assessmentStore';
import { assess, type Assessment } from '../core/assessment';
import { loadCourse, saveCourse } from '../app/courseStore';
import {
  checkLesson,
  lessonById,
  nextLesson,
  recordAttempt,
  skipLesson,
  type CourseProgress,
  type LessonId,
} from '../core/course';
import { loadSettings, saveSettings, type Settings } from '../app/settings';
import { summarizeDrill } from '../core/drill';
import { buildEntry, type HistoryEntry } from '../core/history';
import {
  customProgram,
  PROGRAMS,
  recommendProgram,
  TEST_PROGRAM,
  targetPace,
  usualPace,
  type Program,
  type RoundPlan,
} from '../core/programs';
import { WARNING_SEC } from '../core/workout';
import { useI18n } from '../i18n/context';
import type { Messages } from '../i18n/en';
import { LINK, LOCALE_ORDER, MESSAGES, type Locale } from '../i18n/locales';
import { History } from './History';
import { Home } from './Home';
import { BrandMark, Icon } from './Icon';
import { Labeler, type DetectorRun } from './Labeler';
import { Course, LessonResultCard, type LessonOutcome } from './Course';
import { Progress } from './Progress';
import type { TestOutcome } from './skills';
import { Today } from './Today';
import { LivePanel } from './LivePanel';
import { Report, type WorkoutRecord } from './Report';
import { Review, type ReviewSource } from './Review';
import { SettingsPanel } from './SettingsPanel';
import { SetupGuide } from './SetupGuide';
import { Stage } from './Stage';

const EMPTY_SNAPSHOT: Snapshot = {
  phase: 'idle',
  elapsedMs: 0,
  punches: [],
  drops: [],
  arms: {
    left: { extension: 0, speed: 0, guardDown: false, tracked: false },
    right: { extension: 0, speed: 0, guardDown: false, tracked: false },
  },
  tracking: false,
  quality: 'none',
  guardDown: null,
  progress: null,
  coach: null,
};

type ErrorKey = keyof Messages['errors'];
/** Errors are stored as keys so they re-translate when the language changes. */
type AppError = { key: ErrorKey } | { raw: string };

function cameraError(err: unknown): AppError {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError') return { key: 'cameraBlocked' };
    if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') {
      return { key: 'noCamera' };
    }
    if (err.name === 'NotReadableError') return { key: 'cameraBusy' };
  }
  if (!window.isSecureContext) return { key: 'insecure' };
  return err instanceof Error ? { raw: err.message } : { key: 'cameraGeneric' };
}

function fileError(err: unknown): AppError {
  if (err instanceof Error && err.message === VIDEO_FORMAT_ERROR) return { key: 'videoFormat' };
  return err instanceof Error ? { raw: err.message } : { key: 'videoGeneric' };
}

type View = 'home' | 'today' | 'course' | 'train' | 'progress' | 'history' | 'label' | 'review';

/** The static pages link straight to the test or the course; otherwise the cover comes first. */
const firstView = (): View =>
  LINK.open === 'course' ? 'course' : LINK.open === 'test' || hasSeenHome() ? 'today' : 'home';

/** A course lesson as a one-round workout: its length, and the coach when it has calls. */
const lessonProgram = (id: LessonId): Program => ({
  id: 'lesson',
  restSec: 0,
  rounds: [{ lengthSec: lessonById(id).lengthSec, focus: { kind: 'lesson', id } }],
});

/** Everything the coach's voice needs in the current language. */
const voiceConfig = (msg: Messages, locale: Locale): VoiceConfig => ({
  locale,
  lang: msg.meta.lang,
  handsUp: msg.voice.handsUp,
  numbers: msg.voice.numbers,
  round: msg.voice.round,
  lastRound: msg.voice.lastRound,
  rest: msg.voice.rest,
  tenSeconds: msg.voice.tenSeconds,
  done: msg.voice.done,
});

/** A workout in progress: the program, rounds done so far, and the rest between rounds. */
interface Workout {
  program: Program;
  /** 1-based number of the current (or next, while resting) round. */
  index: number;
  results: RoundResult[];
  /** Pace target of each round started so far (null = no number for that round). */
  targets: (number | null)[];
  /** The athlete's usual pace when the workout began, punches per minute. */
  usual: number | null;
  /** performance.now() at which the rest ends; null while a round runs. */
  restEndsAt: number | null;
}

const roundPace = (r: RoundResult | undefined): number | null =>
  r && r.durationMs > 0 ? r.punches.length / (r.durationMs / 60_000) : null;

/** Target of round `index` (1-based): needs round 1's actual pace for "hold" rounds. */
function targetOf(w: Workout, index: number): number | null {
  const plan = w.program.rounds[index - 1];
  return plan ? targetPace(plan.focus, w.usual, roundPace(w.results[0])) : null;
}

export function App() {
  const { t, locale, setLocale } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AnalysisController | null>(null);

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const settingsRef = useRef(settings);
  const tRef = useRef(t);
  const localeRef = useRef(locale);
  const [source, setSource] = useState<SourceKind | null>(null);
  const [sourceReady, setSourceReady] = useState(false);
  const [engine, setEngine] = useState<EngineStatus>({ state: 'idle' });
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [aspect, setAspect] = useState(16 / 9);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [view, setView] = useState<View>(firstView);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  /** BoxVision Test results, newest first. */
  const [assessments, setAssessments] = useState<Assessment[]>(loadAssessments);
  /** The next workout started is the BoxVision Test (chosen on Today or Progress). */
  const [testMode, setTestMode] = useState(false);
  /** The finished (or abandoned) test, for the report. */
  const [testOutcome, setTestOutcome] = useState<TestOutcome | null>(null);
  /** Course progress, the lesson page open, the lesson about to run and its result. */
  const [course, setCourse] = useState<CourseProgress>(loadCourse);
  const [openLesson, setOpenLesson] = useState<LessonId | null>(null);
  const [lessonMode, setLessonMode] = useState<LessonId | null>(null);
  const [lessonOutcome, setLessonOutcome] = useState<LessonOutcome | null>(null);
  /** The detector's punches from the last analysed video, shown beside the hand labels. */
  const [lastRun, setLastRun] = useState<DetectorRun | null>(null);
  /** The video open in the labeller, and the last one picked for analysis. */
  const [labelVideo, setLabelVideo] = useState<{ file: File; url: string } | null>(null);
  const labelUrlRef = useRef<string | null>(null);
  const [analyzedFile, setAnalyzedFile] = useState<File | null>(null);
  /** The round being reviewed, with an object URL for its video (released on the next one). */
  const [review, setReview] = useState<ReviewSource | null>(null);
  const reviewUrlRef = useRef<string | null>(null);
  const attachIdRef = useRef(0);
  const [workout, setWorkoutState] = useState<Workout | null>(null);
  const workoutRef = useRef<Workout | null>(null);
  const [restLeftMs, setRestLeftMs] = useState(0);
  /** A finished workout, for the report; null after a single round. */
  const [workoutRecord, setWorkoutRecord] = useState<WorkoutRecord | null>(null);
  /** The athlete's previous saved round from the same source, to compare against. */
  const [previous, setPrevious] = useState<HistoryEntry | null>(null);

  /**
   * What the current workout round changes in the settings (length, coach). Kept apart from
   * the athlete's settings so that toggling, say, the bell mid-workout doesn't undo it.
   */
  const roundOverrideRef = useRef<Partial<Settings> | null>(null);

  const setWorkout = useCallback((w: Workout | null) => {
    workoutRef.current = w;
    setWorkoutState(w);
    if (!w) roundOverrideRef.current = null;
  }, []);

  /**
   * Starts round `index` of a workout: the controller gets that round's length and, in a
   * program, its coach setting; the athlete's own settings come back when the workout ends.
   */
  const beginRound = useCallback(
    (w: Workout, index: number) => {
      const c = controllerRef.current;
      const plan: RoundPlan | undefined = w.program.rounds[index - 1];
      if (!c || !plan) return;
      const base = settingsRef.current;
      const focus = plan.focus;
      const calls = focus.kind === 'lesson' ? lessonById(focus.id).calls : null;
      const override: Partial<Settings> = {
        roundLengthSec: plan.lengthSec,
        ...(w.program.id === 'custom'
          ? {}
          : {
              coach: focus.kind === 'combos' || calls !== null,
              coachLevel: focus.kind === 'combos' ? focus.level : base.coachLevel,
              coachCombos: calls,
            }),
      };
      roundOverrideRef.current = override;
      c.updateSettings({ ...base, ...override });
      const targets = [...w.targets];
      targets[index - 1] = targetOf(w, index);
      setWorkout({ ...w, index, targets, restEndsAt: null });
      void c.startRound();
      const total = w.program.rounds.length;
      // A single round (a lesson) has no "round one" to call: the bell is enough.
      if (total > 1) c.announce({ kind: 'round', n: index, last: index === total }, 0.9);
    },
    [setWorkout],
  );

  /** Ends the workout: the athlete's settings return, and the report gets every round. */
  const closeWorkout = useCallback(
    (w: Workout, results: RoundResult[]) => {
      setWorkout(null);
      controllerRef.current?.updateSettings(settingsRef.current);
      const first = results[0];
      const lessonFocus = w.program.rounds[0]?.focus;
      if (w.program.id === 'lesson' && lessonFocus?.kind === 'lesson' && first) {
        setLessonMode(null);
        const result = checkLesson(lessonById(lessonFocus.id), {
          durationMs: first.durationMs,
          endedBy: first.endedBy,
          punches: first.punches,
          drops: first.drops,
          drill: first.drill ? summarizeDrill(first.drill) : null,
        });
        // The demo is synthetic: it can show a lesson, never pass one.
        const saved = first.source === 'camera';
        if (saved && !result.incomplete) {
          setCourse((p) =>
            saveCourse(recordAttempt(p, lessonFocus.id, result.passed, first.startedAt)),
          );
        }
        setLessonOutcome({ result, saved });
      } else {
        setLessonOutcome(null);
      }
      if (w.program.id === 'test') {
        setTestMode(false);
        const scored =
          first && results.length === w.program.rounds.length
            ? assess(
                results.map((r) => ({
                  durationMs: r.durationMs,
                  endedBy: r.endedBy,
                  punches: r.punches,
                  drops: r.drops,
                  drill: r.drill ? summarizeDrill(r.drill) : null,
                })),
                first.startedAt,
              )
            : null;
        if (!scored) {
          setTestOutcome({ kind: 'incomplete' });
        } else {
          // The demo is synthetic: its "level" is shown, never saved.
          const saved = first?.source === 'camera';
          const before = loadAssessments();
          setTestOutcome({ kind: 'done', assessment: scored, previous: before[0] ?? null, saved });
          if (saved) setAssessments(saveAssessment(scored));
        }
      } else {
        setTestOutcome(null);
      }
      setWorkoutRecord(
        results.length > 1 ? { program: w.program, results, targets: w.targets } : null,
      );
    },
    [setWorkout],
  );

  /** History and the labeller's comparison track, for every finished round. */
  const saveToHistory = useCallback((r: RoundResult): void => {
    if (r.video) {
      setLastRun({
        video: r.video,
        detections: r.punches.map((p) => ({ t: p.t / 1000, role: p.role, kind: p.kind })),
      });
    }
    // Demo rounds are synthetic: they don't belong in the athlete's history.
    if (r.source === 'demo') return;
    const entry = buildEntry({
      startedAt: r.startedAt,
      source: r.source,
      durationMs: r.durationMs,
      punches: r.punches,
      drops: r.drops,
      drill: r.drill ? summarizeDrill(r.drill) : null,
    });
    if (entry) setHistory(saveRound(entry));
  }, []);

  const onRoundEnd = useCallback(
    (r: RoundResult) => {
      // Pose detection failed mid-video: the stage shows the error and "Try again"; a partial
      // count is neither a report nor history.
      if (r.endedBy === 'error') return;
      const w = workoutRef.current;
      const before =
        r.source === 'demo' ? null : (loadHistory().find((e) => e.source === r.source) ?? null);
      saveToHistory(r);
      if (w && r.source !== 'file') {
        const results = [...w.results, r];
        if (r.endedBy === 'time' && w.index < w.program.rounds.length) {
          // Between rounds: rest, then the next round starts on its own.
          const restMs = w.program.restSec * 1000;
          setRestLeftMs(restMs);
          setWorkout({ ...w, results, restEndsAt: performance.now() + restMs });
          controllerRef.current?.announce({ kind: 'rest' }, 1.2);
          return;
        }
        closeWorkout(w, results);
        if (r.endedBy === 'time') controllerRef.current?.announce({ kind: 'done' }, 1.2);
        setPrevious(results.length > 1 ? null : before);
      } else {
        setWorkoutRecord(null);
        setPrevious(before);
      }
      setResult(r);
    },
    [setWorkout, saveToHistory, closeWorkout],
  );

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const controller = new AnalysisController(video, canvas, settingsRef.current, {
      onSnapshot: setSnapshot,
      onEngineStatus: setEngine,
      onRoundEnd,
      onAspect: setAspect,
    });
    controllerRef.current = controller;
    const msg = tRef.current;
    controller.setLocaleVoice(voiceConfig(msg, localeRef.current), msg.units.mps);
    // Dev only: `?coach-test` runs the coach on any source, to test its UI without a camera.
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('coach-test')) {
      controller.enableCoachOnAnySource();
    }
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [onRoundEnd]);

  // Spoken cues and on-canvas units follow the interface language.
  useEffect(() => {
    tRef.current = t;
    localeRef.current = locale;
    controllerRef.current?.setLocaleVoice(voiceConfig(t, locale), t.units.mps);
  }, [t, locale]);

  useEffect(() => {
    settingsRef.current = settings;
    controllerRef.current?.updateSettings({ ...settings, ...roundOverrideRef.current });
    saveSettings(settings);
  }, [settings]);

  const patchSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    if (patch.program !== undefined) {
      setTestMode(false);
      setLessonMode(null);
    }
  }, []);

  /**
   * Switches the input. The round can only start once the source has fully loaded
   * (camera streaming, video measured), otherwise a fast click races the loader.
   */
  const attach = useCallback(
    async (
      kind: SourceKind,
      load: (c: AnalysisController) => Promise<void> | void,
      describeError: (err: unknown) => AppError,
    ) => {
      const c = controllerRef.current;
      if (!c) return false;
      // Only the latest choice counts: a camera prompt answered after the athlete picked the
      // demo must neither enable Start nor tear the demo down.
      const id = ++attachIdRef.current;
      const latest = (): boolean => attachIdRef.current === id && controllerRef.current === c;
      setError(null);
      setSource(kind);
      setSourceReady(false);
      try {
        await load(c);
        if (!latest()) return false;
        setSourceReady(true);
        // Keyboard: after picking a source from the panel, Start is the next thing to press.
        // Next frame: Start is still disabled until this state update has rendered.
        if (document.activeElement?.closest('.seg-btn')) {
          requestAnimationFrame(() => document.getElementById('round-toggle')?.focus());
        }
        return true;
      } catch (err) {
        if (!latest()) return false;
        c.detachSource();
        setSource(null);
        setError(describeError(err));
        return false;
      }
    },
    [],
  );

  const startCamera = useCallback(
    () => attach('camera', (c) => c.useCamera(), cameraError),
    [attach],
  );

  const pickFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFileChosen = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      if (await attach('file', (c) => c.useFile(file), fileError)) setAnalyzedFile(file);
    },
    [attach],
  );

  const startDemo = useCallback(() => {
    void attach(
      'demo',
      (c) => {
        c.useDemo();
      },
      () => ({ key: 'cameraGeneric' }),
    );
  }, [attach]);

  // Dev only: `?video=/data/raw/clip.mp4` loads a local recording, so real footage can be
  // tested without the file picker. Same-origin paths only; stripped from production builds.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const url = new URLSearchParams(window.location.search).get('video');
    if (!url?.startsWith('/') || url.startsWith('//')) return;
    let cancelled = false; // StrictMode runs effects twice; only the surviving run loads.
    queueMicrotask(() => {
      if (!cancelled) void attach('file', (c) => c.useVideoUrl(url), fileError);
    });
    return () => {
      cancelled = true;
    };
  }, [attach]);

  // The set-up guide runs before the first camera round or video, then whenever asked for.
  const [guide, setGuide] = useState<'camera' | 'file' | 'info' | null>(null);
  const withGuide = useCallback((purpose: 'camera' | 'file', go: () => void) => {
    if (isGuideDismissed()) go();
    else setGuide(purpose);
  }, []);
  const finishGuide = useCallback(() => {
    const purpose = guide;
    setGuide(null);
    if (purpose === 'camera') void startCamera();
    if (purpose === 'file') pickFile();
  }, [guide, startCamera, pickFile]);
  const openCamera = useCallback(() => {
    withGuide('camera', () => void startCamera());
  }, [withGuide, startCamera]);
  const openFile = useCallback(() => {
    withGuide('file', pickFile);
  }, [withGuide, pickFile]);
  const showGuide = useCallback(() => {
    setGuide('info');
  }, []);

  /** To training with the camera on (if it isn't yet): Start is the next thing to press. */
  const goTrain = useCallback(() => {
    setResult(null);
    setView('train');
    if (source !== 'camera' && source !== 'demo') openCamera();
  }, [source, openCamera]);

  /** Today / Progress: the next workout is the BoxVision Test. */
  const startTest = useCallback(() => {
    setLessonMode(null);
    setTestMode(true);
    goTrain();
  }, [goTrain]);

  /** Course: the next workout is this lesson. */
  const startLesson = useCallback(
    (id: LessonId) => {
      setTestMode(false);
      setLessonMode(id);
      goTrain();
    },
    [goTrain],
  );

  const openCourse = useCallback((id: LessonId | null) => {
    setOpenLesson(id);
    setResult(null);
    setView('course');
  }, []);

  /** Today: the program that trains the weakest skill. */
  const startProgram = useCallback(
    (id: keyof typeof PROGRAMS) => {
      setSettings((s) => ({ ...s, program: id }));
      setTestMode(false);
      setLessonMode(null);
      goTrain();
    },
    [goTrain],
  );

  const running = snapshot.phase === 'running';
  const engineReady = source === 'demo' || engine.state === 'ready';
  const canStart = source !== null && sourceReady && engineReady;

  const resting = workout?.restEndsAt != null;
  // A workout needs timed rounds and someone training: the camera, or the demo to show it.
  // Automatic mode: today's program, chosen from the athlete's own rounds.
  const recommendation = useMemo(() => recommendProgram(history), [history]);
  const plannedProgram = useMemo((): Program | null => {
    if (source !== 'camera' && source !== 'demo') return null;
    if (lessonMode) return lessonProgram(lessonMode);
    if (testMode) return TEST_PROGRAM;
    if (settings.program === 'auto') return PROGRAMS[recommendation.id];
    if (settings.program !== 'custom') return PROGRAMS[settings.program];
    return settings.rounds > 1 && settings.roundLengthSec > 0
      ? customProgram(settings.rounds, settings.roundLengthSec, settings.restSec)
      : null;
  }, [
    source,
    settings.program,
    settings.rounds,
    settings.roundLengthSec,
    settings.restSec,
    recommendation,
    testMode,
    lessonMode,
  ]);

  const nextRound = useCallback(() => {
    const w = workoutRef.current;
    if (!w || w.restEndsAt === null) return;
    beginRound(w, w.index + 1);
  }, [beginRound]);

  /** Ends the workout during a rest and shows the rounds done so far. */
  const endWorkout = useCallback(() => {
    const w = workoutRef.current;
    if (!w) return;
    closeWorkout(w, w.results);
    const last = w.results[w.results.length - 1];
    if (!last) return;
    setPrevious(null);
    setResult(last);
  }, [closeWorkout]);

  // The rest between rounds: a countdown, the clapper at ten seconds, then the next round.
  const restEndsAt = workout?.restEndsAt ?? null;
  useEffect(() => {
    if (restEndsAt === null) return;
    // The rest pauses while the page is hidden (phone locked, app switched): starting a round
    // nobody sees would end it the moment the athlete comes back.
    let endsAt = restEndsAt;
    let lastTick = performance.now();
    let warned = endsAt - lastTick <= WARNING_SEC * 1000;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (document.hidden) endsAt += now - lastTick;
      lastTick = now;
      if (document.hidden) return;
      const left = Math.max(0, endsAt - now);
      setRestLeftMs(left);
      if (!warned && left <= WARNING_SEC * 1000) {
        warned = true;
        controllerRef.current?.cue('clapper');
        controllerRef.current?.announce({ kind: 'tenSeconds' }, 0.4);
      }
      if (left === 0) {
        window.clearInterval(id);
        nextRound();
      }
    }, 200);
    return () => {
      window.clearInterval(id);
    };
  }, [restEndsAt, nextRound]);

  const toggleRound = useCallback(() => {
    const c = controllerRef.current;
    if (!c) return;
    if (running) c.stopRound();
    else if (resting) nextRound();
    else if (canStart) {
      if (plannedProgram) {
        const w: Workout = {
          program: plannedProgram,
          index: 1,
          results: [],
          targets: [],
          usual: usualPace(history),
          restEndsAt: null,
        };
        beginRound(w, 1);
      } else {
        setWorkout(null);
        setTestOutcome(null);
        setLessonOutcome(null);
        void c.startRound();
      }
    }
  }, [running, resting, canStart, plannedProgram, history, nextRound, beginRound, setWorkout]);

  // Screen stays on with the camera up and through the whole workout, rests included.
  useWakeLock(source === 'camera' || running || resting);

  // Pose detection pauses while training is out of sight (see controller.setVisible).
  useEffect(() => {
    controllerRef.current?.setVisible(view === 'train' && result === null);
  }, [view, result]);

  // Every view starts at its top: coming from the long cover, training must not open halfway down.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view, result]);

  /** The × on the stage: closes the camera or the video and returns to the start screen. */
  const removeSource = useCallback(() => {
    const c = controllerRef.current;
    if (!c || c.isRunning()) return;
    attachIdRef.current++; // a camera or video still loading is now stale
    setWorkout(null);
    c.updateSettings(settingsRef.current);
    c.detachSource();
    setSource(null);
    setSourceReady(false);
    setError(null);
  }, [setWorkout]);

  // Space starts/stops a round: hands are in gloves, a big key is easier than a click.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || result || view !== 'train') return;
      const target = e.target as HTMLElement | null;
      // A focused button or text field keeps Space for itself; radio groups (stance, speed)
      // have nothing to do with it, so there Space still starts the round.
      if (target?.closest('select, textarea, button, [contenteditable="true"]')) return;
      if (target instanceof HTMLInputElement && target.type !== 'radio') return;
      e.preventDefault();
      // Holding the key would start and stop the round at once: act on the first press only.
      if (e.repeat) return;
      toggleRound();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [toggleRound, result, view]);

  /** Opens a video in the labeller; the previous one's object URL is released. */
  const openForLabels = useCallback((file: File) => {
    if (labelUrlRef.current) URL.revokeObjectURL(labelUrlRef.current);
    const url = URL.createObjectURL(file);
    labelUrlRef.current = url;
    setLabelVideo({ file, url });
  }, []);

  const closeLabelVideo = useCallback(() => {
    if (labelUrlRef.current) URL.revokeObjectURL(labelUrlRef.current);
    labelUrlRef.current = null;
    setLabelVideo(null);
  }, []);

  /** Opens the video review of the round in the report: its recording, or the analysed file. */
  const openReview = useCallback(async () => {
    const r = result;
    if (!r?.replay) return;
    let blob: Blob | null = null;
    if (r.source === 'file') blob = analyzedFile;
    else if (r.replay.recording) blob = await r.replay.recording;
    if (reviewUrlRef.current) URL.revokeObjectURL(reviewUrlRef.current);
    const url = blob ? URL.createObjectURL(blob) : null;
    reviewUrlRef.current = url;
    setReview({
      url,
      track: r.replay.track,
      mirror: r.replay.mirror,
      punches: r.punches,
      drops: r.drops,
      durationMs: r.durationMs,
      settings: r.settings,
    });
    setView('review');
  }, [result, analyzedFile]);

  const errorText = error ? ('key' in error ? t.errors[error.key] : error.raw) : null;
  const training = view === 'train';

  // From the labeller: back to training with that video loaded, ready to analyse.
  const analyzeLabelled = useCallback(
    (file: File) => {
      setResult(null);
      setView('train');
      void onFileChosen(file);
    },
    [onFileChosen],
  );

  /** The round running now (or about to, while resting), for the HUD. */
  const currentRound = workout
    ? {
        index: workout.index,
        total: workout.program.rounds.length,
        focus: workout.program.rounds[workout.index - 1]?.focus ?? null,
        target: workout.targets[workout.index - 1] ?? null,
        programId: workout.program.id,
      }
    : null;
  const nextRoundInfo =
    workout && resting
      ? {
          focus: workout.program.rounds[workout.index]?.focus ?? null,
          target: targetOf(workout, workout.index + 1),
          programId: workout.program.id,
        }
      : null;

  const navItems: readonly {
    view: View;
    icon: 'today' | 'course' | 'target' | 'chart' | 'history';
    label: string;
  }[] = [
    { view: 'today', icon: 'today', label: t.app.today },
    { view: 'course', icon: 'course', label: t.app.course },
    { view: 'train', icon: 'target', label: t.app.train },
    { view: 'progress', icon: 'chart', label: t.app.progress },
    { view: 'history', icon: 'history', label: t.app.history },
  ];

  return (
    <div className="app">
      <header className="header">
        <button
          type="button"
          className="brand"
          aria-current={view === 'home' ? 'page' : undefined}
          disabled={running || resting}
          onClick={() => {
            setView('home');
          }}
        >
          <BrandMark />
          <span className="brand__name">BoxVision</span>
          <span className="brand__version">v1.4</span>
          {/* The accessible name keeps the visible text and adds where the button goes. */}
          <span className="visually-hidden"> · {t.home.home}</span>
        </button>

        <nav className="nav" aria-label={t.app.nav}>
          {navItems.map((item) => (
            <button
              key={item.view}
              type="button"
              className="nav__item"
              aria-current={
                view === item.view || (view === 'review' && item.view === 'train')
                  ? 'page'
                  : undefined
              }
              aria-label={item.label}
              disabled={(running || resting) && item.view !== 'train'}
              onClick={() => {
                // The menu's Train is free training: a test is started from Today or Progress.
                if (!running && !resting) {
                  setTestMode(false);
                  setLessonMode(null);
                }
                if (item.view === 'course') setOpenLesson(null);
                setView(item.view);
              }}
            >
              <Icon name={item.icon} size={16} />
              <span className="nav__label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="header__end">
          <div className="privacy-note">
            <Icon name="lock" size={15} />
            <span>
              {t.app.onDevice}
              <span className="privacy-note__long">{t.app.privacy}</span>
            </span>
          </div>
          <label className="lang-picker">
            <Icon name="globe" size={16} />
            <span className="visually-hidden">{t.app.language}</span>
            <select
              value={locale}
              onChange={(e) => {
                setLocale(e.target.value as Locale);
              }}
            >
              {LOCALE_ORDER.map((l) => (
                <option key={l} value={l} lang={MESSAGES[l].meta.lang}>
                  {MESSAGES[l].meta.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <main className="view">
        {view === 'review' && review && (
          <Review
            key={review.url ?? 'skeleton'}
            source={review}
            onBack={() => {
              setView('train');
            }}
          />
        )}
        {view === 'home' && (
          <Home
            onOpen={() => {
              markHomeSeen();
              setView('today');
            }}
          />
        )}
        {view === 'today' && (
          <Today
            assessments={assessments}
            history={history}
            onTakeTest={startTest}
            onStartProgram={startProgram}
            course={course}
            onOpenLesson={(id) => {
              openCourse(id);
            }}
            onFreeTraining={() => {
              setTestMode(false);
              goTrain();
            }}
          />
        )}
        {view === 'course' && (
          <Course
            progress={course}
            open={openLesson}
            onOpen={openCourse}
            onStart={startLesson}
            onSkip={(id) => {
              const p = saveCourse(skipLesson(course, id));
              setCourse(p);
              const next = nextLesson(p);
              setOpenLesson(next?.id ?? null);
            }}
          />
        )}
        {view === 'progress' && (
          <Progress
            assessments={assessments}
            onTakeTest={startTest}
            onDelete={(id) => {
              setAssessments(deleteAssessment(id));
            }}
            onOpenLab={() => {
              setView('label');
            }}
          />
        )}
        {view === 'label' && (
          <Labeler
            key={labelVideo?.url ?? ''}
            file={labelVideo?.file ?? null}
            url={labelVideo?.url ?? null}
            onPickFile={openForLabels}
            onClose={closeLabelVideo}
            lastRun={lastRun}
            onAnalyze={analyzeLabelled}
          />
        )}

        {view === 'history' && (
          <History
            entries={history}
            onDelete={(id) => {
              setHistory(deleteRound(id));
            }}
            onClear={() => {
              setHistory(clearHistory());
            }}
            onBack={() => {
              setView('train');
            }}
            onImported={setHistory}
          />
        )}

        {training && result && (
          <Report
            result={result}
            workout={workoutRecord}
            test={testOutcome}
            lesson={
              lessonOutcome ? (
                <LessonResultCard
                  outcome={lessonOutcome}
                  hasNext={nextLesson(course) !== null}
                  onNext={() => {
                    openCourse(nextLesson(course)?.id ?? null);
                  }}
                  onRetry={() => {
                    setLessonOutcome(null);
                    startLesson(lessonOutcome.result.lessonId);
                  }}
                  onCourse={() => {
                    openCourse(null);
                  }}
                />
              ) : null
            }
            onOpenProgress={() => {
              setView('progress');
            }}
            previous={previous}
            history={history}
            onNewRound={() => {
              setResult(null);
              setTestOutcome(null);
              setLessonOutcome(null);
              // The next thing to do is start again: put focus on Start.
              requestAnimationFrame(() => document.getElementById('round-toggle')?.focus());
            }}
            onReview={
              result.replay && result.replay.track.length > 0
                ? () => {
                    void openReview();
                  }
                : null
            }
            onLabel={() => {
              if (analyzedFile && analyzedFile !== labelVideo?.file) openForLabels(analyzedFile);
              setView('label');
            }}
          />
        )}

        {/* Kept mounted behind the report and history so the camera and model stay warm. */}
        <div className="workspace" hidden={!training || result !== null}>
          <h1 className="visually-hidden">{t.app.train}</h1>
          <Stage
            videoRef={videoRef}
            canvasRef={canvasRef}
            source={source}
            aspect={aspect}
            mirror={settings.mirror}
            engine={engine}
            snapshot={snapshot}
            roundLengthSec={
              source === 'file'
                ? 0
                : (workout?.program.rounds[workout.index - 1]?.lengthSec ?? settings.roundLengthSec)
            }
            error={errorText}
            workout={currentRound}
            rest={
              workout && resting
                ? {
                    leftMs: restLeftMs,
                    lastRound: workout.results[workout.results.length - 1] ?? null,
                    next: nextRoundInfo,
                  }
                : null
            }
            onSkipRest={nextRound}
            onEndWorkout={endWorkout}
            onRemove={running || resting ? null : removeSource}
            onCamera={openCamera}
            onUpload={openFile}
            onDemo={startDemo}
            onGuide={showGuide}
          />
          <aside className="panel" aria-label={t.app.controls}>
            <LivePanel
              source={source}
              phase={snapshot.phase}
              canStart={canStart || resting}
              locked={running || resting}
              plan={plannedProgram}
              workout={
                workout
                  ? { index: workout.index, total: workout.program.rounds.length, resting }
                  : null
              }
              target={running ? (currentRound?.target ?? null) : null}
              snapshot={snapshot}
              onCamera={openCamera}
              onUpload={openFile}
              onDemo={startDemo}
              onGuide={showGuide}
              onToggleRound={toggleRound}
            />
            <SettingsPanel
              settings={settings}
              source={source}
              running={running || resting}
              recommendation={recommendation}
              onChange={patchSettings}
              onTestVoice={() => {
                controllerRef.current?.previewVoice(t.voice.test);
              }}
            />
          </aside>
        </div>
      </main>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          void onFileChosen(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <SetupGuide
        open={guide !== null}
        finishLabel={
          guide === 'camera'
            ? t.guide.startCamera
            : guide === 'file'
              ? t.guide.chooseVideo
              : t.guide.done
        }
        onFinish={finishGuide}
        onClose={() => {
          setGuide(null);
        }}
      />

      <footer className="footer">
        <p className="footer__pages">
          <a href={`./${locale}/test/`}>{t.programs.names.test}</a>
          <a href={`./${locale}/course/`}>{t.app.course}</a>
          <a href={`./${locale}/punch-counter/`}>{t.report.methodTitle}</a>
        </p>
        {t.app.footer}
      </footer>
    </div>
  );
}
