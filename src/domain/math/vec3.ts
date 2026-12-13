import type { Aabb, Vec3 } from '../world/types';

export const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

const EPSILON = 1e-9;

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function length(v: Vec3): number {
  return Math.sqrt(dot(v, v));
}

/** Vector unitario, o null si el vector es nulo o contiene valores no finitos. */
export function normalize(v: Vec3): Vec3 | null {
  const len = length(v);
  if (!Number.isFinite(len) || len < EPSILON) {
    return null;
  }
  return scale(v, 1 / len);
}

/** Distancia en el plano XZ. */
export function distanceXZ(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Caja de un cuerpo con los pies en `position`. */
export function bodyAabb(position: Vec3, halfWidth: number, height: number): Aabb {
  return {
    min: { x: position.x - halfWidth, y: position.y, z: position.z - halfWidth },
    max: { x: position.x + halfWidth, y: position.y + height, z: position.z + halfWidth },
  };
}

/** true si las cajas se solapan con volumen positivo. Tocarse en una cara no cuenta. */
export function aabbOverlap(a: Aabb, b: Aabb): boolean {
  return (
    a.min.x < b.max.x &&
    a.max.x > b.min.x &&
    a.min.y < b.max.y &&
    a.max.y > b.min.y &&
    a.min.z < b.max.z &&
    a.max.z > b.min.z
  );
}

/** true si las cajas se solapan en el plano XZ, ignorando la altura. */
export function aabbOverlapXZ(a: Aabb, b: Aabb): boolean {
  return a.min.x < b.max.x && a.max.x > b.min.x && a.min.z < b.max.z && a.max.z > b.min.z;
}

/** Distancia en XZ de un punto a una caja. 0 si el punto está dentro. */
export function distancePointAabbXZ(p: Vec3, box: Aabb): number {
  const dx = Math.max(box.min.x - p.x, 0, p.x - box.max.x);
  const dz = Math.max(box.min.z - p.z, 0, p.z - box.max.z);
  return Math.hypot(dx, dz);
}

const AXES = ['x', 'y', 'z'] as const;

/**
 * Raycast contra una caja (método de slabs). `direction` debe ser unitario.
 * Devuelve la distancia al impacto en [0, maxDistance], o null si no hay impacto.
 */
export function rayAabb(origin: Vec3, direction: Vec3, box: Aabb, maxDistance: number): number | null {
  let tMin = 0;
  let tMax = maxDistance;
  for (const axis of AXES) {
    const o = origin[axis];
    const d = direction[axis];
    const lo = box.min[axis];
    const hi = box.max[axis];
    if (Math.abs(d) < EPSILON) {
      if (o < lo || o > hi) {
        return null;
      }
      continue;
    }
    const inv = 1 / d;
    let t1 = (lo - o) * inv;
    let t2 = (hi - o) * inv;
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }
  return tMin;
}
