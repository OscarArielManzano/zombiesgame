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

const copyVec = (v: Vec3): Vec3 => ({ x: v.x, y: v.y, z: v.z });

/** Copia el estado visible del mundo a un snapshot nuevo. */
export function createSnapshot(world: World): Snapshot {
  const { wave } = world;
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
      position: copyVec(p.position),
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
      position: copyVec(z.position),
      yaw: z.yaw,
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
