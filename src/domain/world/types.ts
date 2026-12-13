import type { RngState } from '../rng';

/**
 * Tipos del mundo como datos planos (design.md, sección 4).
 * Sin métodos ni referencias al motor: todo se puede serializar y enviar por red.
 * Las entidades se referencian por ID numérico estable.
 */

export type EntityId = number;

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Caja alineada con los ejes, en metros. */
export interface Aabb {
  readonly min: Vec3;
  readonly max: Vec3;
}

export type WeaponKind = 'pistol' | 'shotgun' | 'smg' | 'assault_rifle';

/**
 * Estado de un arma que posee un jugador. Las estadísticas fijas (daño, cadencia, etc.) están en
 * `config/balance.ts`, indexadas por `kind`.
 */
export interface Weapon {
  readonly id: EntityId;
  readonly kind: WeaponKind;
  readonly ownerId: EntityId;
  readonly ammoInMagazine: number;
  readonly ammoReserve: number;
  /** Segundos hasta poder disparar otra vez. */
  readonly fireCooldown: number;
  /** Segundos restantes de recarga. 0 si no está recargando. */
  readonly reloadRemaining: number;
}

export interface Player {
  readonly id: EntityId;
  readonly position: Vec3;
  /** Rotación horizontal en radianes. */
  readonly yaw: number;
  /** Rotación vertical en radianes. */
  readonly pitch: number;
  readonly health: number;
  readonly maxHealth: number;
  /** Segundos desde el último daño recibido. Controla la regeneración. */
  readonly secondsSinceDamage: number;
  readonly points: number;
  readonly weaponIds: readonly EntityId[];
  readonly activeWeaponId: EntityId | null;
  readonly alive: boolean;
}

export interface Zombie {
  readonly id: EntityId;
  readonly position: Vec3;
  readonly yaw: number;
  readonly health: number;
  readonly maxHealth: number;
  /** Metros por segundo, fijado al aparecer según la oleada. */
  readonly speed: number;
  /** Segundos hasta poder atacar otra vez. */
  readonly attackCooldown: number;
  readonly targetPlayerId: EntityId | null;
}

export interface Zone {
  readonly id: EntityId;
  readonly name: string;
  readonly open: boolean;
  readonly spawnPoints: readonly Vec3[];
}

/** Obstáculo entre dos zonas. Mientras está cerrado bloquea el paso a jugadores y zombies. */
export interface Barrier {
  readonly id: EntityId;
  readonly zoneAId: EntityId;
  readonly zoneBId: EntityId;
  readonly cost: number;
  readonly open: boolean;
  readonly bounds: Aabb;
}

export interface World {
  /** Número de ticks simulados desde el inicio. */
  readonly tick: number;
  /** Siguiente ID libre. Los IDs no se reutilizan. */
  readonly nextEntityId: EntityId;
  /** Estado del generador aleatorio con semilla (ver `rng.ts`). */
  readonly rngState: RngState;
  readonly players: readonly Player[];
  readonly zombies: readonly Zombie[];
  readonly weapons: readonly Weapon[];
  readonly zones: readonly Zone[];
  readonly barriers: readonly Barrier[];
}
