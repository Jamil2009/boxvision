import type { SessionSummary } from './summary';
import type { GuardDropEvent, PunchEvent } from './types';

const round = (x: number, digits: number): number => Number(x.toFixed(digits));

const CSV_HEADER = [
  'id',
  'time_s',
  'hand',
  'side',
  'type',
  'peak_speed_mps',
  'duration_ms',
  'elbow_angle_deg',
] as const;

/** One row per punch, ready for a spreadsheet or pandas. */
export function punchesToCsv(punches: readonly PunchEvent[]): string {
  const rows = punches.map((p) =>
    [
      p.id,
      round(p.t / 1000, 3),
      p.role,
      p.side,
      p.kind,
      round(p.peakSpeed, 2),
      Math.round(p.durationMs),
      Math.round(p.elbowAngle),
    ].join(','),
  );
  return [CSV_HEADER.join(','), ...rows].join('\n') + '\n';
}

export interface SessionExport {
  format: 'boxvision.session';
  version: 1;
  createdAt: string;
  source: string;
  settings: Record<string, unknown>;
  summary: SessionSummary;
  punches: readonly PunchEvent[];
  guardDrops: readonly GuardDropEvent[];
}

export function sessionToJson(data: Omit<SessionExport, 'format' | 'version'>): string {
  const payload: SessionExport = { format: 'boxvision.session', version: 1, ...data };
  return JSON.stringify(payload, null, 2);
}
