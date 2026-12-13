import { BALANCE, type Balance, type BodySize } from '../config/balance';
import { aabbOverlap, bodyAabb } from '../math/vec3';
import type { Aabb, Player, PlayerInput, Vec3, World } from '../world/types';

/** Separación mínima con una pared tras resolver una colisión, para no quedar solapado por redondeo. */
const SKIN = 1e-4;
/** Límite de la mirada vertical, un poco menos de 90 grados. */
export const MAX_PITCH = Math.PI / 2 - 0.01;

/** Cajas que bloquean el paso: paredes y barreras cerradas (requisitos 5.1 y 7.3). */
export function solidBoxes(world: World): readonly Aabb[] {
  const closed = world.barriers.filter((b) => !b.open).map((b) => b.bounds);
  return closed.length === 0 ? world.walls : [...world.walls, ...closed];
}

/** Vector hacia delante en el plano XZ para un yaw. Con yaw 0 mira hacia -Z. */
export function forwardXZ(yaw: number): Vec3 {
  return { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
}

/** Vector hacia la derecha en el plano XZ para un yaw. */
export function rightXZ(yaw: number): Vec3 {
  return { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
}

/** Dirección de la mirada en 3D a partir de yaw y pitch. */
export function lookDirection(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}

function moveAxis(
  position: Vec3,
  axis: 'x' | 'z',
  delta: number,
  body: BodySize,
  solids: readonly Aabb[],
): Vec3 {
  if (delta === 0) {
    return position;
  }
  let moved: Vec3 = axis === 'x' ? { ...position, x: position.x + delta } : { ...position, z: position.z + delta };
  for (const solid of solids) {
    const box = bodyAabb(moved, body.halfWidth, body.height);
    if (!aabbOverlap(box, solid)) {
      continue;
    }
    const limit = delta > 0 ? solid.min[axis] - body.halfWidth - SKIN : solid.max[axis] + body.halfWidth + SKIN;
    moved = axis === 'x' ? { ...moved, x: limit } : { ...moved, z: limit };
  }
  return moved;
}

/**
 * Desplaza un cuerpo en el plano XZ y lo detiene contra las cajas sólidas. Resuelve cada eje por
 * separado, así el cuerpo se desliza a lo largo de las paredes.
 * El desplazamiento por tick debe ser menor que el grosor de las paredes para no atravesarlas.
 */
export function moveBody(position: Vec3, displacement: Vec3, body: BodySize, solids: readonly Aabb[]): Vec3 {
  const afterX = moveAxis(position, 'x', displacement.x, body, solids);
  return moveAxis(afterX, 'z', displacement.z, body, solids);
}

function clampAxis(value: number): number {
  return Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
}

/** Normaliza la intención de movimiento. Valores no finitos cuentan como 0. */
export function sanitizeInput(input: PlayerInput): PlayerInput {
  return { forward: clampAxis(input.forward), right: clampAxis(input.right), sprint: input.sprint };
}

/** Velocidad deseada en XZ según la intención y la orientación del jugador (requisito 2.1). */
export function desiredVelocity(player: Player, balance: Balance = BALANCE): Vec3 {
  const { forward, right, sprint } = player.input;
  const f = forwardXZ(player.yaw);
  const r = rightXZ(player.yaw);
  let x = f.x * forward + r.x * right;
  let z = f.z * forward + r.z * right;
  const len = Math.hypot(x, z);
  if (len === 0) {
    return { x: 0, y: 0, z: 0 };
  }
  if (len > 1) {
    x /= len;
    z /= len;
  }
  const speed = sprint && forward > 0 ? balance.player.sprintSpeed : balance.player.walkSpeed;
  return { x: x * speed, y: 0, z: z * speed };
}

/** Mueve a todos los jugadores vivos un paso de `dt` segundos. */
export function movePlayers(world: World, dt: number, balance: Balance = BALANCE): World {
  const solids = solidBoxes(world);
  return {
    ...world,
    players: world.players.map((p) => {
      if (!p.alive) {
        return p;
      }
      const v = desiredVelocity(p, balance);
      if (v.x === 0 && v.z === 0) {
        return p;
      }
      const position = moveBody(p.position, { x: v.x * dt, y: 0, z: v.z * dt }, balance.player.body, solids);
      return { ...p, position };
    }),
  };
}
