import type { WeaponKind } from '../world/types';

/**
 * Valores de balance del juego (design.md, sección 4). Todos los números de oleadas, daño,
 * puntos y precios viven aquí. Son valores iniciales para ajustar jugando.
 * Unidades: metros, segundos, radianes, puntos de vida.
 */

export interface WeaponStats {
  /** Balas por cargador. */
  readonly magazineSize: number;
  /** Munición de reserva al comprar el arma. */
  readonly maxReserve: number;
  /** Daño de cada perdigón al cuerpo. */
  readonly damage: number;
  /** Perdigones por disparo. 1 para armas de bala única. */
  readonly pellets: number;
  /** Semiángulo del cono de dispersión, en radianes. Cada perdigón cae dentro del cono. */
  readonly spread: number;
  /** Disparos por segundo. */
  readonly fireRate: number;
  /** Alcance máximo del raycast, en metros. */
  readonly range: number;
  /** Segundos de recarga. */
  readonly reloadTime: number;
  /** Precio del arma en el wall-buy. El arma predeterminada solo vende munición. */
  readonly wallBuyCost: number;
  /** Precio de rellenar la munición en el wall-buy. */
  readonly ammoCost: number;
}

/** Cuerpo de un personaje: caja con los pies en la posición. */
export interface BodySize {
  readonly halfWidth: number;
  readonly height: number;
}

export interface Balance {
  readonly player: {
    readonly maxHealth: number;
    readonly walkSpeed: number;
    readonly sprintSpeed: number;
    readonly eyeHeight: number;
    readonly body: BodySize;
    /** Segundos sin daño antes de empezar a regenerar (requisito 2.3). */
    readonly regenDelay: number;
    /** Vida recuperada por segundo al regenerar. */
    readonly regenPerSecond: number;
    readonly startingPoints: number;
    /** Arma predeterminada. El jugador siempre la conserva (requisito 6.5). */
    readonly startingWeapon: WeaponKind;
    /** Máximo de armas que lleva a la vez, contando la predeterminada (requisito 6.5). */
    readonly maxWeapons: number;
    /** Distancia máxima para comprar en una barrera o un wall-buy. */
    readonly buyRange: number;
  };
  readonly waves: {
    /** Segundos antes de la primera oleada. */
    readonly initialDelay: number;
    /** Zombies de la oleada 1. */
    readonly baseZombieCount: number;
    /** Zombies añadidos por cada oleada siguiente. */
    readonly zombieCountPerWave: number;
    /** Máximo de zombies vivos a la vez. El resto espera a que haya hueco. */
    readonly maxAliveZombies: number;
    /** Segundos entre dos spawns. */
    readonly spawnInterval: number;
    readonly baseZombieHealth: number;
    /** Vida añadida por oleada. */
    readonly zombieHealthPerWave: number;
    readonly baseZombieSpeed: number;
    readonly zombieSpeedPerWave: number;
    readonly maxZombieSpeed: number;
    /** Segundos de pausa entre oleadas (requisito 3.4). */
    readonly pauseBetweenWaves: number;
    /** Oleada usada para medir rendimiento (requisito 9.2). */
    readonly referenceWave: number;
  };
  readonly zombie: {
    readonly body: BodySize;
    /** Altura desde los pies donde empieza la cabeza. */
    readonly headBottom: number;
    readonly headHalfWidth: number;
    readonly attackDamage: number;
    readonly attackRange: number;
    /** Segundos entre ataques (requisito 7.2). */
    readonly attackCooldown: number;
  };
  readonly ai: {
    /** Tamaño de celda del grid de navegación, en metros. */
    readonly navCellSize: number;
    /** Segundos entre recálculos de camino de un zombie. */
    readonly repathInterval: number;
  };
  readonly combat: {
    /** Multiplicador de daño en la cabeza (requisito 6.3). */
    readonly headshotMultiplier: number;
  };
  readonly points: {
    /** Puntos por cada zombie impactado en un disparo, sin importar cuántos perdigones le den. */
    readonly perHit: number;
    readonly perKill: number;
    readonly perHeadshotKill: number;
  };
  readonly prices: {
    /** Coste de cada barrera, en el orden en que se definen en el mapa. */
    readonly barriers: readonly number[];
  };
  readonly weapons: Readonly<Record<WeaponKind, WeaponStats>>;
}

export const BALANCE: Balance = {
  player: {
    maxHealth: 100,
    walkSpeed: 4.5,
    sprintSpeed: 7,
    eyeHeight: 1.7,
    body: { halfWidth: 0.3, height: 1.8 },
    regenDelay: 4,
    regenPerSecond: 25,
    startingPoints: 500,
    startingWeapon: 'glock18',
    maxWeapons: 2,
    buyRange: 1.5,
  },
  waves: {
    initialDelay: 5,
    baseZombieCount: 6,
    zombieCountPerWave: 3,
    maxAliveZombies: 30,
    spawnInterval: 1.5,
    baseZombieHealth: 150,
    zombieHealthPerWave: 100,
    baseZombieSpeed: 1.4,
    zombieSpeedPerWave: 0.15,
    maxZombieSpeed: 4,
    pauseBetweenWaves: 10,
    referenceWave: 10,
  },
  zombie: {
    body: { halfWidth: 0.3, height: 1.8 },
    headBottom: 1.5,
    headHalfWidth: 0.15,
    attackDamage: 40,
    attackRange: 1.2,
    attackCooldown: 1,
  },
  ai: {
    navCellSize: 0.5,
    repathInterval: 0.5,
  },
  combat: {
    headshotMultiplier: 2.5,
  },
  points: {
    perHit: 10,
    perKill: 60,
    perHeadshotKill: 100,
  },
  prices: {
    barriers: [750, 1250],
  },
  weapons: {
    // Glock 18: pistola automática de cargador largo y daño bajo. Es el arma predeterminada.
    glock18: {
      magazineSize: 17,
      maxReserve: 136,
      damage: 35,
      pellets: 1,
      spread: 0.015,
      fireRate: 8,
      range: 35,
      reloadTime: 1.6,
      wallBuyCost: 500,
      ammoCost: 250,
    },
    shotgun: {
      magazineSize: 6,
      maxReserve: 54,
      damage: 30,
      pellets: 8,
      spread: 0.08,
      fireRate: 1.2,
      range: 12,
      reloadTime: 3,
      wallBuyCost: 1200,
      ammoCost: 600,
    },
    smg: {
      magazineSize: 30,
      maxReserve: 210,
      damage: 40,
      pellets: 1,
      spread: 0.02,
      fireRate: 12,
      range: 30,
      reloadTime: 2.2,
      wallBuyCost: 1000,
      ammoCost: 500,
    },
    assault_rifle: {
      magazineSize: 30,
      maxReserve: 240,
      damage: 70,
      pellets: 1,
      spread: 0.01,
      fireRate: 9,
      range: 80,
      reloadTime: 2.5,
      wallBuyCost: 1600,
      ammoCost: 800,
    },
  },
};

/** Zombies totales de la oleada `wave` (empieza en 1). Requisito 3.1. */
export function zombieCountForWave(wave: number, balance: Balance = BALANCE): number {
  return balance.waves.baseZombieCount + balance.waves.zombieCountPerWave * (wave - 1);
}

/** Vida de un zombie en la oleada `wave`. Requisito 3.2. */
export function zombieHealthForWave(wave: number, balance: Balance = BALANCE): number {
  return balance.waves.baseZombieHealth + balance.waves.zombieHealthPerWave * (wave - 1);
}

/** Velocidad de un zombie en la oleada `wave`, limitada por `maxZombieSpeed`. Requisito 3.2. */
export function zombieSpeedForWave(wave: number, balance: Balance = BALANCE): number {
  const speed = balance.waves.baseZombieSpeed + balance.waves.zombieSpeedPerWave * (wave - 1);
  return Math.min(speed, balance.waves.maxZombieSpeed);
}
