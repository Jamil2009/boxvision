import { describe, expect, it } from 'vitest';
import {
  frameAt,
  nextPunchIndex,
  packLandmarks,
  prevPunchIndex,
  punchAt,
  unpackLandmarks,
  type TrackFrame,
} from './replay';

const frame = (t: number): TrackFrame => ({ t, pts: new Float32Array([t / 1000, 0.5, 1]) });

describe('replay track', () => {
  it('packs and unpacks landmarks', () => {
    const lm = [
      { x: 0.25, y: 0.5, z: 0.1, visibility: 0.9 },
      { x: 0.75, y: 0.125, z: -0.2, visibility: 0.5 },
    ];
    const back = unpackLandmarks(packLandmarks(lm));
    expect(back).toHaveLength(2);
    expect(back[0]?.x).toBeCloseTo(0.25);
    expect(back[1]?.visibility).toBeCloseTo(0.5);
    expect(back[0]?.z).toBe(0); // depth isn't needed to draw
  });

  it('finds the frame on screen at a time', () => {
    const track = [frame(0), frame(33), frame(66), frame(100)];
    expect(frameAt(track, 50)?.t).toBe(33);
    expect(frameAt(track, 100)?.t).toBe(100);
    expect(frameAt(track, -10)?.t).toBe(0);
    // Long after the last frame (athlete gone): nothing to draw.
    expect(frameAt(track, 2000)).toBeNull();
    expect(frameAt([], 10)).toBeNull();
  });

  it('steps from punch to punch', () => {
    const times = [1000, 2500, 4000];
    expect(nextPunchIndex(times, 0)).toBe(0);
    expect(nextPunchIndex(times, 1000)).toBe(1); // already on a punch: go to the next
    expect(nextPunchIndex(times, 4000)).toBe(-1);
    expect(prevPunchIndex(times, 4000)).toBe(1);
    expect(prevPunchIndex(times, 2600)).toBe(1);
    expect(prevPunchIndex(times, 900)).toBe(-1);
  });

  it('names the punch at the playhead', () => {
    expect(punchAt([1000, 1300], 1120)).toBe(0);
    expect(punchAt([1000, 1300], 1200)).toBe(1);
    expect(punchAt([1000], 1600)).toBe(-1);
  });
});
