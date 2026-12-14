import { BALANCE } from './domain/config/balance';
import { LABORATORY } from './domain/map/laboratory';
import type { EntityId, WeaponKind, World } from './domain/world/types';
import { findPlayer, giveWeapon, replacePlayer } from './domain/world/world';

/**
 * Opciones de depuración, solo con `?debug` en la URL. Sirven para probar sin tener que ganar los
 * puntos o las armas jugando, por ejemplo `?debug&points=5000&weapons=shotgun`.
 * Con `zone=N` el jugador empieza en la zona N y con `wave=N` en la oleada N. Sin `debug` no hacen nada: los parámetros sueltos se ignoran. Con `seed=N` la partida es siempre
 * la misma.
 */
export interface DebugOptions {
  readonly enabled: boolean;
  /** Puntos iniciales del jugador. */
  readonly points: number | null;
  /** Armas extra que se le dan al empezar, hasta el máximo de armas. */
  readonly weapons: readonly WeaponKind[];
  /** Zona (1 a 3) en la que empieza el jugador, con las puertas anteriores abiertas. */
  readonly zone: number | null;
  /** Oleada con la que empieza la partida, por ejemplo 10 para medir la de referencia. */
  readonly wave: number | null;
  /** Semilla de la partida. Si es null, cada partida usa una distinta. */
  readonly seed: number | null;
}

const WEAPON_KINDS = Object.keys(BALANCE.weapons) as WeaponKind[];

export function parseDebugOptions(search: string): DebugOptions {
  const params = new URLSearchParams(search);
  if (!params.has('debug')) {
    return { enabled: false, points: null, weapons: [], wave: null, zone: null, seed: null };
  }
  const rawPoints = Number(params.get('points'));
  const points = params.has('points') && Number.isFinite(rawPoints) && rawPoints >= 0 ? Math.floor(rawPoints) : null;
  const weapons = (params.get('weapons') ?? '')
    .split(',')
    .filter((name): name is WeaponKind => (WEAPON_KINDS as string[]).includes(name));
  const rawSeed = Number(params.get('seed'));
  const seed = params.has('seed') && Number.isInteger(rawSeed) ? rawSeed : null;
  const rawWave = Number(params.get('wave'));
  const wave = params.has('wave') && Number.isInteger(rawWave) && rawWave >= 1 ? rawWave : null;
  const rawZone = Number(params.get('zone'));
  const zone = params.has('zone') && Number.isInteger(rawZone) && rawZone >= 1 && rawZone <= LABORATORY.zones.length ? rawZone : null;
  return { enabled: true, points, weapons, wave, zone, seed };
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
  if (options.wave !== null) {
    // La oleada siguiente a la que se guarda es la que empieza tras la cuenta atrás inicial.
    next = { ...next, wave: { ...next.wave, number: options.wave - 1 } };
  }
  if (options.zone !== null) {
    next = startInZone(next, playerId, options.zone - 1);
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

/** Abre las puertas hasta la zona `index` y pone al jugador en el centro de esa zona. */
function startInZone(world: World, playerId: EntityId, index: number): World {
  const interior = LABORATORY.zones[index]?.interior;
  const player = findPlayer(world, playerId);
  if (!interior || !player) {
    return world;
  }
  const opened: World = {
    ...world,
    barriers: world.barriers.map((barrier, i) => (i < index ? { ...barrier, open: true } : barrier)),
    zones: world.zones.map((zone, i) => (i <= index ? { ...zone, open: true } : zone)),
  };
  const position = {
    x: (interior.min.x + interior.max.x) / 2,
    y: 0,
    z: (interior.min.z + interior.max.z) / 2,
  };
  return replacePlayer(opened, { ...player, position });
}
