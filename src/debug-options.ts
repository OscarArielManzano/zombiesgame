import { BALANCE } from './domain/config/balance';
import type { EntityId, WeaponKind, World } from './domain/world/types';
import { findPlayer, giveWeapon, replacePlayer } from './domain/world/world';

/**
 * Opciones de depuración, solo con `?debug` en la URL. Sirven para probar sin tener que ganar los
 * puntos o las armas jugando, por ejemplo `?debug&points=5000&weapons=shotgun`.
 * Sin `debug` no hacen nada: los parámetros sueltos se ignoran. Con `seed=N` la partida es siempre
 * la misma.
 */
export interface DebugOptions {
  readonly enabled: boolean;
  /** Puntos iniciales del jugador. */
  readonly points: number | null;
  /** Armas extra que se le dan al empezar, hasta el máximo de armas. */
  readonly weapons: readonly WeaponKind[];
  /** Semilla de la partida. Si es null, cada partida usa una distinta. */
  readonly seed: number | null;
}

const WEAPON_KINDS = Object.keys(BALANCE.weapons) as WeaponKind[];

export function parseDebugOptions(search: string): DebugOptions {
  const params = new URLSearchParams(search);
  if (!params.has('debug')) {
    return { enabled: false, points: null, weapons: [], seed: null };
  }
  const rawPoints = Number(params.get('points'));
  const points = params.has('points') && Number.isFinite(rawPoints) && rawPoints >= 0 ? Math.floor(rawPoints) : null;
  const weapons = (params.get('weapons') ?? '')
    .split(',')
    .filter((name): name is WeaponKind => (WEAPON_KINDS as string[]).includes(name));
  const rawSeed = Number(params.get('seed'));
  const seed = params.has('seed') && Number.isInteger(rawSeed) ? rawSeed : null;
  return { enabled: true, points, weapons, seed };
}

/** Aplica las opciones al jugador antes de empezar la partida. */
export function applyDebugOptions(world: World, playerId: EntityId, options: DebugOptions): World {
  if (!options.enabled) {
    return world;
  }
  let next = world;
  const player = findPlayer(next, playerId);
  if (player && options.points !== null) {
    next = replacePlayer(next, { ...player, points: options.points });
  }
  for (const kind of options.weapons) {
    const current = findPlayer(next, playerId);
    if (!current || current.weaponIds.length >= BALANCE.player.maxWeapons) {
      break;
    }
    next = giveWeapon(next, playerId, kind).world;
  }
  return next;
}
