import { describe, expect, it } from 'vitest';
import { punchesToCsv } from './exportData';

describe('punchesToCsv', () => {
  it('writes a header and one rounded row per punch', () => {
    const csv = punchesToCsv([
      {
        id: 1,
        t: 1234.5678,
        side: 'left',
        role: 'lead',
        kind: 'straight',
        peakSpeed: 4.5678,
        durationMs: 151.4,
        elbowAngle: 168.6,
      },
    ]);
    expect(csv).toBe(
      'id,time_s,hand,side,type,peak_speed_mps,duration_ms,elbow_angle_deg\n1,1.235,lead,left,straight,4.57,151,169\n',
    );
  });

  it('writes only the header for an empty session', () => {
    expect(punchesToCsv([]).trim().split('\n')).toHaveLength(1);
  });
});
