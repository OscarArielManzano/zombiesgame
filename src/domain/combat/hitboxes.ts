import { BALANCE, type Balance } from '../config/balance';
import type { Aabb, Zombie } from '../world/types';

export interface ZombieHitboxes {
  readonly head: Aabb;
  readonly body: Aabb;
}

/** Hitboxes de un zombie: la cabeza encima del cuerpo, más estrecha (requisitos 6.3 y 6.4). */
export function zombieHitboxes(zombie: Zombie, balance: Balance = BALANCE): ZombieHitboxes {
  const { body, headBottom, headHalfWidth } = balance.zombie;
  const { x, y, z } = zombie.position;
  return {
    body: {
      min: { x: x - body.halfWidth, y, z: z - body.halfWidth },
      max: { x: x + body.halfWidth, y: y + headBottom, z: z + body.halfWidth },
    },
    head: {
      min: { x: x - headHalfWidth, y: y + headBottom, z: z - headHalfWidth },
      max: { x: x + headHalfWidth, y: y + body.height, z: z + headHalfWidth },
    },
  };
}
