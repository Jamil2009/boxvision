import type { HandRole, PunchKind } from '../core/types';

/** 83_400 ms → "1:23". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const formatSpeed = (mps: number | null): string => (mps === null ? '—' : mps.toFixed(1));

export const ROLE_LABEL: Record<HandRole, string> = { lead: 'Lead', rear: 'Rear' };

export const KIND_LABEL: Record<PunchKind, string> = {
  straight: 'Straight',
  hook: 'Hook',
  uppercut: 'Uppercut',
};

/** Boxing shorthand for the punch, e.g. lead straight = jab. */
export function punchName(role: HandRole, kind: PunchKind): string {
  if (kind === 'straight') return role === 'lead' ? 'Jab' : 'Cross';
  return `${ROLE_LABEL[role]} ${KIND_LABEL[kind].toLowerCase()}`;
}
