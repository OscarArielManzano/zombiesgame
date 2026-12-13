import { createRngState } from '../rng';
import type { EntityId, World } from './types';

/** Crea un mundo vacío. El mapa, los jugadores y las armas se añaden después. */
export function createWorld(seed: number): World {
  return {
    tick: 0,
    nextEntityId: 1,
    rngState: createRngState(seed),
    players: [],
    zombies: [],
    weapons: [],
    zones: [],
    barriers: [],
  };
}

/** Reserva un ID nuevo. Devuelve el ID y el mundo con el contador avanzado. */
export function allocateEntityId(world: World): { readonly id: EntityId; readonly world: World } {
  return { id: world.nextEntityId, world: { ...world, nextEntityId: world.nextEntityId + 1 } };
}
