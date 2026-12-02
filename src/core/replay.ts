/**
 * Video review: the pose the model saw in every frame of a round, kept compactly so the
 * round can be replayed at any speed with the skeleton and the punches drawn on the video.
 * Pure functions; the player is src/ui/Review.tsx.
 */
import type { ImageLandmark } from './types';

/** One frame of the round: time from the round start (ms) and the 33 image landmarks. */
export interface TrackFrame {
  t: number;
  /** x, y, visibility for each of the 33 landmarks (99 numbers). */
  pts: Float32Array;
}

const STRIDE = 3;

/** Packs a frame's landmarks: about 400 bytes instead of 33 objects. */
export function packLandmarks(image: readonly ImageLandmark[]): Float32Array {
  const out = new Float32Array(image.length * STRIDE);
  image.forEach((p, i) => {
    out[i * STRIDE] = p.x;
    out[i * STRIDE + 1] = p.y;
    out[i * STRIDE + 2] = p.visibility;
  });
  return out;
}

export function unpackLandmarks(pts: Float32Array): ImageLandmark[] {
  const out: ImageLandmark[] = [];
  for (let i = 0; i + STRIDE - 1 < pts.length; i += STRIDE) {
    out.push({ x: pts[i] ?? 0, y: pts[i + 1] ?? 0, z: 0, visibility: pts[i + 2] ?? 0 });
  }
  return out;
}

/** A frame this far from the playhead is stale: the athlete was out of frame, ms. */
export const MAX_FRAME_GAP_MS = 250;

/**
 * The frame showing at `t` (ms): the last one at or before it, by binary search, or null
 * when there is none close enough.
 */
export function frameAt(track: readonly TrackFrame[], t: number): TrackFrame | null {
  let lo = 0;
  let hi = track.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const f = track[mid];
    if (!f) break;
    if (f.t <= t) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  const frame = best >= 0 ? track[best] : track[0];
  return frame && Math.abs(t - frame.t) <= MAX_FRAME_GAP_MS ? frame : null;
}

/** Punches closer than this to the playhead count as "here" when stepping, ms. */
const STEP_EPS_MS = 40;

/** Index of the first punch after `t`, or -1. Punches are sorted by time. */
export function nextPunchIndex(times: readonly number[], t: number): number {
  return times.findIndex((pt) => pt > t + STEP_EPS_MS);
}

/** Index of the last punch before `t`, or -1. */
export function prevPunchIndex(times: readonly number[], t: number): number {
  for (let i = times.length - 1; i >= 0; i--) {
    if ((times[i] ?? Infinity) < t - STEP_EPS_MS) return i;
  }
  return -1;
}

/** Index of the punch at the playhead (within `withinMs` either side), or -1. */
export function punchAt(times: readonly number[], t: number, withinMs = 250): number {
  let best = -1;
  for (const [i, pt] of times.entries()) {
    const d = Math.abs(pt - t);
    if (d <= withinMs && (best < 0 || d < Math.abs((times[best] ?? Infinity) - t))) best = i;
  }
  return best;
}
