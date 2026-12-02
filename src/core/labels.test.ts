import { describe, expect, it } from 'vitest';
import { evaluate, type Detection } from './evaluation';
import {
  addLabel,
  labelKind,
  labelRole,
  parseLabelFile,
  removeNearest,
  serializeLabelFile,
  videoKey,
  type LabelFile,
  type PunchLabel,
} from './labels';

const L = (t: number, number: number | null = 1, sure = true): PunchLabel => ({ t, number, sure });
const D = (
  t: number,
  role: 'lead' | 'rear' = 'lead',
  kind: Detection['kind'] = 'straight',
): Detection => ({ t, role, kind });

describe('labels', () => {
  it('derives hand and type from the punch number', () => {
    expect(labelRole(L(0, 4))).toBe('rear');
    expect(labelKind(L(0, 4))).toBe('hook');
    expect(labelRole(L(0, null))).toBeNull();
  });

  it('keeps labels sorted and replaces a double mark of the same punch', () => {
    let list = addLabel([], L(2));
    list = addLabel(list, L(1));
    list = addLabel(list, L(2.05, 2)); // same punch, corrected to a cross
    expect(list.map((l) => [l.t, l.number])).toEqual([
      [1, 1],
      [2.05, 2],
    ]);
  });

  it('removes the nearest label only when it is close', () => {
    const list = [L(1), L(2), L(3)];
    expect(removeNearest(list, 2.1).map((l) => l.t)).toEqual([1, 3]);
    expect(removeNearest(list, 5)).toHaveLength(3);
  });

  it('round-trips the file format and rejects bad input', () => {
    const file: LabelFile = {
      format: 'boxvision.labels',
      version: 1,
      video: { name: 'clip.mp4', durationSec: 10.16, sizeBytes: 2_141_733 },
      labels: [L(0.5), L(1.2, null, false)],
      updatedAt: '2026-12-02T10:00:00.000Z',
    };
    expect(parseLabelFile(serializeLabelFile(file))).toEqual(file);
    expect(parseLabelFile('nope')).toBeNull();
    expect(parseLabelFile('{"format":"other"}')).toBeNull();
    const dirty = {
      ...file,
      labels: [L(1), { t: -1, number: 1, sure: true }, { t: 2, number: 9, sure: true }],
    };
    expect(parseLabelFile(JSON.stringify(dirty))?.labels).toHaveLength(1);
  });

  it('identifies a video by name, size and duration', () => {
    expect(videoKey('a.mp4', 10, 1.234)).toBe('a.mp4|10|1.23');
  });
});

describe('evaluate', () => {
  it('counts hits, misses and extras within the tolerance', () => {
    const e = evaluate([D(1.05), D(3.0), D(6)], [L(1), L(3.1), L(5)]);
    expect([e.tp, e.fp, e.fn]).toEqual([2, 1, 1]);
    expect(e.precision).toBeCloseTo(2 / 3);
    expect(e.recall).toBeCloseTo(2 / 3);
    expect(e.missed.map((l) => l.t)).toEqual([5]);
    expect(e.extra.map((d) => d.t)).toEqual([6]);
  });

  it('ignores detections on unsure moments', () => {
    const e = evaluate([D(1), D(2)], [L(1), L(2, 1, false)]);
    expect([e.tp, e.fp, e.fn]).toEqual([1, 0, 0]);
    expect(e.precision).toBe(1);
  });

  it('matches one-to-one: two detections cannot claim one label', () => {
    const e = evaluate([D(1), D(1.1)], [L(1.05)]);
    expect([e.tp, e.fp]).toEqual([1, 1]);
  });

  it('scores hand and type on matched punches with a confusion matrix', () => {
    const e = evaluate(
      [D(1, 'lead', 'straight'), D(2, 'lead', 'hook'), D(3, 'lead', 'straight'), D(4, 'rear')],
      [L(1, 1), L(2, 3), L(3, 3), L(4, null)],
    );
    expect(e.hand).toEqual({ correct: 3, total: 3 }); // the unknown-hand label isn't scored
    expect(e.type.correct).toBe(2);
    expect(e.type.total).toBe(3);
    expect(e.type.matrix.hook.straight).toBe(1); // a hook called straight
  });

  it('finds the largest matching, not the nearest-first one', () => {
    // Nearest-first would give 1.00 → 1.05 and leave 1.20 without a label.
    const e = evaluate([D(1.0), D(1.2)], [L(0.84), L(1.05)]);
    expect([e.tp, e.fp, e.fn]).toEqual([2, 0, 0]);
  });

  it('handles empty inputs', () => {
    const e = evaluate([], []);
    expect([e.precision, e.recall, e.f1]).toEqual([0, 0, 0]);
  });
});
