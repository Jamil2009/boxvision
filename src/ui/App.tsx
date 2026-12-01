import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnalysisController,
  type EngineStatus,
  type RoundResult,
  type Snapshot,
  type SourceKind,
} from '../app/controller';
import { loadSettings, saveSettings, type Settings } from '../app/settings';
import { BrandMark, Icon } from './Icon';
import { LivePanel } from './LivePanel';
import { Report } from './Report';
import { isGuideDismissed } from '../app/guideStorage';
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
};

function cameraErrorMessage(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError') {
      return 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.';
    }
    if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') {
      return 'No camera was found on this device.';
    }
    if (err.name === 'NotReadableError') {
      return 'The camera is in use by another app. Close it and try again.';
    }
  }
  if (!window.isSecureContext) return 'The camera only works over HTTPS or on localhost.';
  return err instanceof Error ? err.message : 'Could not start the camera.';
}

const fileErrorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : 'Could not open this video.';

export function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AnalysisController | null>(null);

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const settingsRef = useRef(settings);
  const [source, setSource] = useState<SourceKind | null>(null);
  const [sourceReady, setSourceReady] = useState(false);
  const [engine, setEngine] = useState<EngineStatus>({ state: 'idle' });
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [aspect, setAspect] = useState(16 / 9);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const controller = new AnalysisController(video, canvas, settingsRef.current, {
      onSnapshot: setSnapshot,
      onEngineStatus: setEngine,
      onRoundEnd: setResult,
      onAspect: setAspect,
    });
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    settingsRef.current = settings;
    controllerRef.current?.updateSettings(settings);
    saveSettings(settings);
  }, [settings]);

  const patchSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  /**
   * Switches the input. The round can only start once the source has fully loaded
   * (camera streaming, video measured), otherwise a fast click races the loader.
   */
  const attach = useCallback(
    async (
      kind: SourceKind,
      load: (c: AnalysisController) => Promise<void> | void,
      describeError: (err: unknown) => string,
    ) => {
      const c = controllerRef.current;
      if (!c) return;
      setError(null);
      setSource(kind);
      setSourceReady(false);
      try {
        await load(c);
        if (controllerRef.current === c) setSourceReady(true);
      } catch (err) {
        c.detachSource();
        setSource(null);
        setError(describeError(err));
      }
    },
    [],
  );

  const startCamera = useCallback(
    () => attach('camera', (c) => c.useCamera(), cameraErrorMessage),
    [attach],
  );

  const pickFile = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const onFileChosen = useCallback(
    async (file: File | undefined) => {
      if (file) await attach('file', (c) => c.useFile(file), fileErrorMessage);
    },
    [attach],
  );

  const startDemo = useCallback(() => {
    void attach(
      'demo',
      (c) => {
        c.useDemo();
      },
      String,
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
      if (!cancelled) void attach('file', (c) => c.useVideoUrl(url), fileErrorMessage);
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

  const running = snapshot.phase === 'running';
  const engineReady = source === 'demo' || engine.state === 'ready';
  const canStart = source !== null && sourceReady && engineReady;

  const toggleRound = useCallback(() => {
    const c = controllerRef.current;
    if (!c) return;
    if (running) c.stopRound();
    else if (canStart) void c.startRound();
  }, [running, canStart]);

  // Space starts/stops a round: hands are in gloves, a big key is easier than a click.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || result) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, select, textarea, button, [contenteditable="true"]')) return;
      e.preventDefault();
      toggleRound();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [toggleRound, result]);

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <BrandMark />
          BoxVision
          <span className="brand__version">v0.2</span>
        </div>
        <div className="privacy-note">
          <Icon name="lock" size={15} />
          <span>
            On-device<span className="privacy-note__long"> · video never leaves this browser</span>
          </span>
        </div>
      </header>

      {result && (
        <Report
          result={result}
          onNewRound={() => {
            setResult(null);
          }}
        />
      )}

      {/* Kept mounted under the report so the camera and model stay warm between rounds. */}
      <main className="workspace" hidden={result !== null}>
        <Stage
          videoRef={videoRef}
          canvasRef={canvasRef}
          source={source}
          aspect={aspect}
          mirror={settings.mirror}
          engine={engine}
          snapshot={snapshot}
          roundLengthSec={source === 'file' ? 0 : settings.roundLengthSec}
          error={error}
          onCamera={openCamera}
          onUpload={openFile}
          onDemo={startDemo}
          onGuide={showGuide}
        />
        <aside className="panel" aria-label="Round controls and live statistics">
          <LivePanel
            source={source}
            phase={snapshot.phase}
            canStart={canStart}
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
            running={running}
            onChange={patchSettings}
          />
        </aside>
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
          guide === 'camera' ? 'Start camera' : guide === 'file' ? 'Choose video' : 'Done'
        }
        onFinish={finishGuide}
        onClose={() => {
          setGuide(null);
        }}
      />

      <footer className="footer">
        BoxVision · built by Jamil Faraj · pose estimation by MediaPipe (Apache-2.0)
      </footer>
    </div>
  );
}
