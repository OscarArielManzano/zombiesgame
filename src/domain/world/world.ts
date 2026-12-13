import { BALANCE, type Balance } from '../config/balance';
import { createRngState } from '../rng';
import type { EntityId, Player, Vec3, Weapon, WeaponKind, World } from './types';

/** Crea un mundo vacío. El mapa, los jugadores y las armas se añaden después. */
export function createWorld(seed: number, balance: Balance = BALANCE): World {
  return {
    tick: 0,
    nextEntityId: 1,
    rngState: createRngState(seed),
    players: [],
    zombies: [],
    weapons: [],
    zones: [],
    barriers: [],
    wallBuys: [],
    walls: [],
    navGrid: null,
    wave: { phase: 'waiting', number: 0, timer: balance.waves.initialDelay, toSpawn: 0, spawnCooldown: 0 },
    gameOver: false,
  };
}

/** Reserva un ID nuevo. Devuelve el ID y el mundo con el contador avanzado. */
export function allocateEntityId(world: World): { readonly id: EntityId; readonly world: World } {
  return { id: world.nextEntityId, world: { ...world, nextEntityId: world.nextEntityId + 1 } };
}

export function findPlayer(world: World, playerId: EntityId): Player | undefined {
  return world.players.find((p) => p.id === playerId);
}

export function findWeapon(world: World, weaponId: EntityId): Weapon | undefined {
  return world.weapons.find((w) => w.id === weaponId);
}

export function replacePlayer(world: World, player: Player): World {
  return { ...world, players: world.players.map((p) => (p.id === player.id ? player : p)) };
}

export function replaceWeapon(world: World, weapon: Weapon): World {
  return { ...world, weapons: world.weapons.map((w) => (w.id === weapon.id ? weapon : w)) };
}

/** Arma nueva con el cargador y la reserva llenos. */
function createWeapon(id: EntityId, ownerId: EntityId, kind: WeaponKind, balance: Balance): Weapon {
  const stats = balance.weapons[kind];
  return {
    id,
    kind,
    ownerId,
    ammoInMagazine: stats.magazineSize,
    ammoReserve: stats.maxReserve,
    fireCooldown: 0,
    reloadRemaining: 0,
  };
}

/**
 * Da un arma al jugador y la deja activa. No comprueba el límite de armas: la economía decide
 * antes si hay hueco o qué arma se reemplaza (ver `economy.ts`).
 */
export function giveWeapon(
  world: World,
  playerId: EntityId,
  kind: WeaponKind,
  balance: Balance = BALANCE,
): { readonly world: World; readonly weaponId: EntityId } {
  const player = findPlayer(world, playerId);
  if (!player) {
    throw new Error('giveWeapon: jugador inexistente ' + String(playerId));
  }
  const allocated = allocateEntityId(world);
  const weapon = createWeapon(allocated.id, playerId, kind, balance);
  const withWeapon: World = { ...allocated.world, weapons: [...allocated.world.weapons, weapon] };
  const updatedPlayer: Player = {
    ...player,
    weaponIds: [...player.weaponIds, weapon.id],
    activeWeaponId: weapon.id,
  };
  return { world: replacePlayer(withWeapon, updatedPlayer), weaponId: weapon.id };
}

/**
 * Quita un arma al jugador. Nunca quita el arma predeterminada. Si era la activa, la activa pasa
 * a ser la predeterminada.
 */
export function removeWeapon(world: World, playerId: EntityId, weaponId: EntityId): World {
  const player = findPlayer(world, playerId);
  if (!player || weaponId === player.defaultWeaponId || !player.weaponIds.includes(weaponId)) {
    return world;
  }
  const updatedPlayer: Player = {
    ...player,
    weaponIds: player.weaponIds.filter((id) => id !== weaponId),
    activeWeaponId: player.activeWeaponId === weaponId ? player.defaultWeaponId : player.activeWeaponId,
  };
  const withoutWeapon: World = { ...world, weapons: world.weapons.filter((w) => w.id !== weaponId) };
  return replacePlayer(withoutWeapon, updatedPlayer);
}

/** Añade un jugador en `position` con los puntos iniciales y el arma predeterminada (requisito 3.5). */
export function addPlayer(
  world: World,
  position: Vec3,
  balance: Balance = BALANCE,
): { readonly world: World; readonly playerId: EntityId } {
  const playerAlloc = allocateEntityId(world);
  const weaponAlloc = allocateEntityId(playerAlloc.world);
  const weapon = createWeapon(weaponAlloc.id, playerAlloc.id, balance.player.startingWeapon, balance);
  const player: Player = {
    id: playerAlloc.id,
    position,
    yaw: 0,
    pitch: 0,
    input: { forward: 0, right: 0, sprint: false },
    health: balance.player.maxHealth,
    maxHealth: balance.player.maxHealth,
    secondsSinceDamage: 0,
    points: balance.player.startingPoints,
    weaponIds: [weapon.id],
    activeWeaponId: weapon.id,
    defaultWeaponId: weapon.id,
    alive: true,
  };
  return {
    world: {
      ...weaponAlloc.world,
      players: [...weaponAlloc.world.players, player],
      weapons: [...weaponAlloc.world.weapons, weapon],
    },
    playerId: player.id,
  };
}
