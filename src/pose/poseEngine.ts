import {
  FilesetResolver,
  PoseLandmarker,
  type PoseLandmarkerOptions,
} from '@mediapipe/tasks-vision';
import type { PoseFrame } from '../core/types';

import type { ModelVariant } from './models';

/** Resolves a path in `public/` against the page, so the build works from any sub-path. */
const asset = (path: string): string => new URL(path, document.baseURI).href;

/**
 * Thin wrapper around MediaPipe PoseLandmarker. All assets are self-hosted (see
 * scripts/prepare-assets.mjs); inference runs on the GPU when WebGL is available and
 * falls back to the CPU otherwise.
 */
type Fileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
type Delegate = 'GPU' | 'CPU';

const optionsFor = (variant: ModelVariant, delegate: Delegate): PoseLandmarkerOptions => ({
  baseOptions: { modelAssetPath: asset(`models/pose_landmarker_${variant}.task`), delegate },
  runningMode: 'VIDEO',
  numPoses: 1,
  minPoseDetectionConfidence: 0.5,
  minPosePresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
});

export class PoseEngine {
  private lastTimestamp = 0;

  private constructor(
    private landmarker: PoseLandmarker,
    private readonly fileset: Fileset,
    readonly variant: ModelVariant,
    readonly delegate: Delegate,
  ) {}

  static async create(variant: ModelVariant): Promise<PoseEngine> {
    const fileset = await FilesetResolver.forVisionTasks(asset('mediapipe/wasm'));
    for (const delegate of ['GPU', 'CPU'] as const) {
      try {
        const landmarker = await PoseLandmarker.createFromOptions(
          fileset,
          optionsFor(variant, delegate),
        );
        return new PoseEngine(landmarker, fileset, variant, delegate);
      } catch (err) {
        if (delegate === 'CPU') throw err;
      }
    }
    throw new Error('Unreachable');
  }

  /**
   * Replaces the landmarker with a fresh one. MediaPipe's tracker carries the last pose (and its
   * smoothing state) from frame to frame, so re-analysing a file only gives identical results
   * if it starts from a clean tracker. The model file is cached, so this takes milliseconds.
   */
  async reset(warmOn?: HTMLVideoElement): Promise<void> {
    const fresh = await PoseLandmarker.createFromOptions(
      this.fileset,
      optionsFor(this.variant, this.delegate),
    );
    this.landmarker.close();
    this.landmarker = fresh;
    this.lastTimestamp = 0;
    if (warmOn) this.warmUp(warmOn);
  }

  /**
   * A new landmarker builds its GPU programs on its first frames, which takes seconds. During
   * a file analysis the video would keep playing meanwhile and its opening punches go unseen
   * (measured: the first ~1.5 s of a clip lost on every run). Running it on the video's current
   * frame first does that work before playback. The warm-up is the same on every run, so repeat
   * analyses still match.
   */
  private warmUp(video: HTMLVideoElement): void {
    if (video.readyState < 2) return;
    for (let i = 0; i < 3; i++) {
      this.lastTimestamp += 1;
      this.landmarker.detectForVideo(video, this.lastTimestamp);
    }
  }

  /**
   * Starts a new timeline for MediaPipe. Its tracker smooths landmarks using the timestamps it
   * is given, so a file must be fed its own media time, not the wall clock, for repeat runs to
   * match. Returns the base to add to media time; timestamps must still never go backwards.
   */
  beginTimeline(): number {
    return this.lastTimestamp + 1000;
  }

  /**
   * Detects the pose in the current video frame. `t` is the session clock for the analyser.
   * `timestamp` is MediaPipe's clock (defaults to the wall clock); it is forced to be strictly
   * increasing, as MediaPipe requires.
   */
  detect(video: HTMLVideoElement, t: number, timestamp = performance.now()): PoseFrame | null {
    const now = Math.max(timestamp, this.lastTimestamp + 1);
    this.lastTimestamp = now;
    const result = this.landmarker.detectForVideo(video, now);
    const image = result.landmarks[0];
    const world = result.worldLandmarks[0];
    if (!image || !world) return null;
    return {
      t,
      image: image.map((p) => ({ x: p.x, y: p.y, z: p.z, visibility: p.visibility })),
      world: world.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      aspect: video.videoWidth > 0 ? video.videoWidth / video.videoHeight : 16 / 9,
    };
  }

  close(): void {
    this.landmarker.close();
  }
}
