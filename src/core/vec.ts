import type { Vec3 } from './types';

export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);

export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));

export const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });

/** Angle at vertex `b` of the triangle a-b-c, in degrees (180 = straight line). */
export function angleDeg(a: Vec3, b: Vec3, c: Vec3): number {
  const u = sub(a, b);
  const v = sub(c, b);
  const denom = length(u) * length(v);
  if (denom === 0) return 0;
  const cos = Math.min(1, Math.max(-1, dot(u, v) / denom));
  return (Math.acos(cos) * 180) / Math.PI;
}
