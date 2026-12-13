import type { EntityId, Vec3, WavePhase, WeaponKind, World } from '../domain/world/types';

/**
 * Vista de solo lectura del estado del juego para el renderer y el HUD (design.md, sección 5).
 * Son datos planos y serializables, copiados del `World`: no comparten referencias con él, así que
 * ningún consumidor puede modificar el estado interno del dominio.
 */

export interface WeaponSnapshot {
  readonly id: EntityId;
  readonly kind: WeaponKind;
  readonly ammoInMagazine: number;
  readonly ammoReserve: number;
  readonly reloading: boolean;
  /** true para el arma predeterminada, que el jugador no puede perder. */
  readonly isDefault: boolean;
}

export interface PlayerSnapshot {
  readonly id: EntityId;
  readonly position: Vec3;
  readonly yaw: number;
  readonly pitch: number;
  readonly health: number;
  readonly maxHealth: number;
  readonly points: number;
  readonly alive: boolean;
  readonly activeWeaponId: EntityId | null;
  readonly weapons: readonly WeaponSnapshot[];
}

export interface ZombieSnapshot {
  readonly id: EntityId;
  readonly position: Vec3;
  readonly yaw: number;
  readonly health: number;
  readonly maxHealth: number;
}

export interface ZoneSnapshot {
  readonly id: EntityId;
  readonly name: string;
  readonly open: boolean;
}

export interface BarrierSnapshot {
  readonly id: EntityId;
  readonly zoneAId: EntityId;
  readonly zoneBId: EntityId;
  readonly cost: number;
  readonly open: boolean;
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface WallBuySnapshot {
  readonly id: EntityId;
  readonly weaponKind: WeaponKind;
  readonly zoneId: EntityId;
  readonly position: Vec3;
}

export interface WaveSnapshot {
  readonly phase: WavePhase;
  /** Número de la oleada actual. 0 antes de la primera. */
  readonly number: number;
  /** Segundos que faltan para la siguiente oleada. 0 mientras hay una en curso. */
  readonly secondsUntilNext: number;
  /** Zombies que faltan por eliminar: los vivos más los que aún no han aparecido. */
  readonly zombiesRemaining: number;
}

export interface Snapshot {
  readonly tick: number;
  readonly wave: WaveSnapshot;
  readonly players: readonly PlayerSnapshot[];
  readonly zombies: readonly ZombieSnapshot[];
  readonly zones: readonly ZoneSnapshot[];
  readonly barriers: readonly BarrierSnapshot[];
  readonly wallBuys: readonly WallBuySnapshot[];
  readonly gameOver: boolean;
}

/** Estado anterior y fracción de tick transcurrida, para dibujar entre dos ticks (ver `createSnapshot`). */
export interface Interpolation {
  /** Mundo antes del último tick. */
  readonly previous: World;
  /** De 0 (estado anterior) a 1 (estado actual). */
  readonly alpha: number;
}

/** Si una entidad se movió más que esto entre dos ticks, se trata como un salto y no se interpola. */
const MAX_INTERPOLATED_DISTANCE = 3;

const copyVec = (v: Vec3): Vec3 => ({ x: v.x, y: v.y, z: v.z });

function lerpVec(previous: Vec3 | undefined, current: Vec3, alpha: number): Vec3 {
  if (!previous || Math.hypot(current.x - previous.x, current.z - previous.z) > MAX_INTERPOLATED_DISTANCE) {
    return copyVec(current);
  }
  return {
    x: previous.x + (current.x - previous.x) * alpha,
    y: previous.y + (current.y - previous.y) * alpha,
    z: previous.z + (current.z - previous.z) * alpha,
  };
}

/** Interpola entre dos ángulos por el camino corto. */
function lerpAngle(previous: number | undefined, current: number, alpha: number): number {
  if (previous === undefined) {
    return current;
  }
  const twoPi = Math.PI * 2;
  const delta = ((((current - previous + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
  return previous + delta * alpha;
}

/**
 * Copia el estado visible del mundo a un snapshot nuevo.
 *
 * Con `interpolation`, las posiciones de jugadores y zombies (y la orientación de los zombies) se
 * mezclan con las del tick anterior. Así el renderer dibuja movimiento fluido en pantallas que no
 * van a 60 Hz. La mirada del jugador (yaw y pitch) no se interpola, para no retrasar el ratón.
 */
export function createSnapshot(world: World, interpolation?: Interpolation): Snapshot {
  const { wave } = world;
  const alpha = interpolation ? Math.min(1, Math.max(0, interpolation.alpha)) : 1;
  const previousPlayers = new Map(interpolation?.previous.players.map((p) => [p.id, p]));
  const previousZombies = new Map(interpolation?.previous.zombies.map((z) => [z.id, z]));
  return {
    tick: world.tick,
    wave: {
      phase: wave.phase,
      number: wave.number,
      secondsUntilNext: wave.phase === 'in_progress' ? 0 : Math.max(0, wave.timer),
      zombiesRemaining: world.zombies.length + wave.toSpawn,
    },
    players: world.players.map((p) => ({
      id: p.id,
      position: lerpVec(previousPlayers.get(p.id)?.position, p.position, alpha),
      yaw: p.yaw,
      pitch: p.pitch,
      health: p.health,
      maxHealth: p.maxHealth,
      points: p.points,
      alive: p.alive,
      activeWeaponId: p.activeWeaponId,
      weapons: world.weapons
        .filter((w) => w.ownerId === p.id)
        .map((w) => ({
          id: w.id,
          kind: w.kind,
          ammoInMagazine: w.ammoInMagazine,
          ammoReserve: w.ammoReserve,
          reloading: w.reloadRemaining > 0,
          isDefault: w.id === p.defaultWeaponId,
        })),
    })),
    zombies: world.zombies.map((z) => ({
      id: z.id,
      position: lerpVec(previousZombies.get(z.id)?.position, z.position, alpha),
      yaw: lerpAngle(previousZombies.get(z.id)?.yaw, z.yaw, alpha),
      health: z.health,
      maxHealth: z.maxHealth,
    })),
    zones: world.zones.map((z) => ({ id: z.id, name: z.name, open: z.open })),
    barriers: world.barriers.map((b) => ({
      id: b.id,
      zoneAId: b.zoneAId,
      zoneBId: b.zoneBId,
      cost: b.cost,
      open: b.open,
      min: copyVec(b.bounds.min),
      max: copyVec(b.bounds.max),
    })),
    wallBuys: world.wallBuys.map((w) => ({
      id: w.id,
      weaponKind: w.weaponKind,
      zoneId: w.zoneId,
      position: copyVec(w.position),
    })),
    gameOver: world.gameOver,
  };
}
