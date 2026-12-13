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

/** Crea un arma con el cargador y la reserva llenos, la añade al jugador y la deja activa. */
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
  const stats = balance.weapons[kind];
  const weapon: Weapon = {
    id: allocated.id,
    kind,
    ownerId: playerId,
    ammoInMagazine: stats.magazineSize,
    ammoReserve: stats.maxReserve,
    fireCooldown: 0,
    reloadRemaining: 0,
  };
  const withWeapon: World = { ...allocated.world, weapons: [...allocated.world.weapons, weapon] };
  const updatedPlayer: Player = {
    ...player,
    weaponIds: [...player.weaponIds, weapon.id],
    activeWeaponId: weapon.id,
  };
  return { world: replacePlayer(withWeapon, updatedPlayer), weaponId: weapon.id };
}

/** Añade un jugador en `position` con los puntos iniciales y la pistola (requisito 3.5). */
export function addPlayer(
  world: World,
  position: Vec3,
  balance: Balance = BALANCE,
): { readonly world: World; readonly playerId: EntityId } {
  const allocated = allocateEntityId(world);
  const player: Player = {
    id: allocated.id,
    position,
    yaw: 0,
    pitch: 0,
    input: { forward: 0, right: 0, sprint: false },
    health: balance.player.maxHealth,
    maxHealth: balance.player.maxHealth,
    secondsSinceDamage: 0,
    points: balance.player.startingPoints,
    weaponIds: [],
    activeWeaponId: null,
    alive: true,
  };
  const withPlayer: World = { ...allocated.world, players: [...allocated.world.players, player] };
  const armed = giveWeapon(withPlayer, player.id, balance.player.startingWeapon, balance);
  return { world: armed.world, playerId: player.id };
}
