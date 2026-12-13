import type { RngState } from '../rng';

/**
 * Tipos del mundo como datos planos (design.md, sección 4).
 * Sin métodos ni referencias al motor: todo se puede serializar y enviar por red.
 * Las entidades se referencian por ID numérico estable.
 *
 * Ejes: Y hacia arriba. Con yaw 0 el jugador mira hacia -Z (convención de PlayCanvas).
 * Las posiciones de jugadores y zombies son la de los pies.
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

export type WeaponKind = 'glock18' | 'shotgun' | 'smg' | 'assault_rifle';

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

/** Intención de movimiento que el jugador mantiene entre ticks. */
export interface PlayerInput {
  /** -1 (atrás) a 1 (adelante). */
  readonly forward: number;
  /** -1 (izquierda) a 1 (derecha). */
  readonly right: number;
  readonly sprint: boolean;
}

export interface Player {
  readonly id: EntityId;
  readonly position: Vec3;
  /** Rotación horizontal en radianes. */
  readonly yaw: number;
  /** Rotación vertical en radianes. Positivo mira hacia arriba. */
  readonly pitch: number;
  readonly input: PlayerInput;
  readonly health: number;
  readonly maxHealth: number;
  /** Segundos desde el último daño recibido. Controla la regeneración. */
  readonly secondsSinceDamage: number;
  readonly points: number;
  /** Armas que lleva el jugador. Como máximo `balance.player.maxWeapons`. */
  readonly weaponIds: readonly EntityId[];
  readonly activeWeaponId: EntityId | null;
  /** Arma predeterminada: el jugador siempre la conserva y no se puede reemplazar. */
  readonly defaultWeaponId: EntityId;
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
  /** Celdas del grid de navegación que faltan por recorrer, en orden. */
  readonly path: readonly number[];
  /** Segundos hasta recalcular el camino. */
  readonly repathCooldown: number;
}

export interface Zone {
  readonly id: EntityId;
  readonly name: string;
  readonly open: boolean;
  readonly spawnPoints: readonly Vec3[];
}

/** Obstáculo entre dos zonas. Mientras está cerrado bloquea el paso a jugadores, zombies y balas. */
export interface Barrier {
  readonly id: EntityId;
  readonly zoneAId: EntityId;
  readonly zoneBId: EntityId;
  readonly cost: number;
  readonly open: boolean;
  readonly bounds: Aabb;
}

/** Punto fijo en una pared donde se compra un arma y su munición. */
export interface WallBuy {
  readonly id: EntityId;
  readonly weaponKind: WeaponKind;
  readonly zoneId: EntityId;
  readonly position: Vec3;
}

/**
 * Grid de navegación en el plano XZ, generado desde el mapa (ver `ai/nav-grid.ts`).
 * Índice de celda = cz * width + cx.
 */
export interface NavGrid {
  readonly originX: number;
  readonly originZ: number;
  readonly cellSize: number;
  readonly width: number;
  readonly depth: number;
  /** true si una pared bloquea la celda. */
  readonly blocked: readonly boolean[];
  /** ID de la barrera que ocupa la celda, o 0 si ninguna. Solo bloquea si la barrera está cerrada. */
  readonly barrierAt: readonly EntityId[];
}

export type WavePhase = 'waiting' | 'in_progress' | 'pause';

export interface WaveState {
  readonly phase: WavePhase;
  /** Número de la oleada actual. 0 antes de la primera. */
  readonly number: number;
  /** Segundos restantes en `waiting` o `pause`. */
  readonly timer: number;
  /** Zombies de la oleada actual que faltan por aparecer. */
  readonly toSpawn: number;
  /** Segundos hasta el siguiente spawn. */
  readonly spawnCooldown: number;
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
  readonly wallBuys: readonly WallBuy[];
  /** Geometría estática que bloquea el paso y las balas. */
  readonly walls: readonly Aabb[];
  readonly navGrid: NavGrid | null;
  readonly wave: WaveState;
  readonly gameOver: boolean;
}
