import { BALANCE, type Balance } from '../config/balance';
import type { DomainEvent, PurchaseFailure, PurchaseItem, StepResult } from '../events';
import { distancePointAabbXZ, distanceXZ } from '../math/vec3';
import { findPlayer, giveWeapon, removeWeapon, replacePlayer, replaceWeapon } from '../world/world';
import type { EntityId, Player, WeaponKind, World } from '../world/types';

/** Objetivo de una compra, según lo que el jugador tiene delante. */
export type PurchaseTarget =
  | { readonly kind: 'barrier'; readonly barrierId: EntityId }
  | { readonly kind: 'wall_buy'; readonly wallBuyId: EntityId };

function reject(world: World, playerId: EntityId, reason: PurchaseFailure, cost: number | null): StepResult {
  const events: DomainEvent[] = [{ type: 'purchase_result', playerId, success: false, reason, cost }];
  return { world, events };
}

function accept(world: World, playerId: EntityId, item: PurchaseItem, cost: number): StepResult {
  const events: DomainEvent[] = [{ type: 'purchase_result', playerId, success: true, item, cost }];
  return { world, events };
}

function charge(world: World, player: Player, cost: number): World {
  return replacePlayer(world, { ...player, points: player.points - cost });
}

function buyBarrier(world: World, player: Player, barrierId: EntityId, balance: Balance): StepResult {
  const barrier = world.barriers.find((b) => b.id === barrierId);
  if (!barrier) {
    return reject(world, player.id, 'not_found', null);
  }
  if (barrier.open) {
    return reject(world, player.id, 'already_open', barrier.cost);
  }
  if (distancePointAabbXZ(player.position, barrier.bounds) > balance.player.buyRange) {
    return reject(world, player.id, 'too_far', barrier.cost);
  }
  if (player.points < barrier.cost) {
    return reject(world, player.id, 'insufficient_points', barrier.cost);
  }
  // Abrir la barrera abre las dos zonas que conecta para el resto de la partida (requisito 5.2).
  const opened: World = {
    ...charge(world, player, barrier.cost),
    barriers: world.barriers.map((b) => (b.id === barrierId ? { ...b, open: true } : b)),
    zones: world.zones.map((z) => (z.id === barrier.zoneAId || z.id === barrier.zoneBId ? { ...z, open: true } : z)),
  };
  return accept(opened, player.id, { kind: 'barrier', barrierId }, barrier.cost);
}

function buyFromWall(world: World, player: Player, wallBuyId: EntityId, balance: Balance): StepResult {
  const wallBuy = world.wallBuys.find((w) => w.id === wallBuyId);
  if (!wallBuy) {
    return reject(world, player.id, 'not_found', null);
  }
  const stats = balance.weapons[wallBuy.weaponKind];
  const owned = world.weapons.find((w) => w.ownerId === player.id && w.kind === wallBuy.weaponKind);
  const cost = owned ? stats.ammoCost : stats.wallBuyCost;
  if (distanceXZ(player.position, wallBuy.position) > balance.player.buyRange) {
    return reject(world, player.id, 'too_far', cost);
  }

  if (owned) {
    // El jugador ya tiene el arma: el wall-buy vende munición (requisito 4.3).
    if (owned.ammoInMagazine >= stats.magazineSize && owned.ammoReserve >= stats.maxReserve) {
      return reject(world, player.id, 'ammo_full', cost);
    }
    if (player.points < cost) {
      return reject(world, player.id, 'insufficient_points', cost);
    }
    const refilled = replaceWeapon(charge(world, player, cost), {
      ...owned,
      ammoInMagazine: stats.magazineSize,
      ammoReserve: stats.maxReserve,
      reloadRemaining: 0,
    });
    return accept(refilled, player.id, { kind: 'ammo', weaponKind: wallBuy.weaponKind }, cost);
  }

  // Arma nueva. Con el máximo de armas se reemplaza una que no sea la predeterminada (requisito 6.5).
  let victimId: EntityId | undefined;
  if (player.weaponIds.length >= balance.player.maxWeapons) {
    victimId = replaceableWeapon(player);
    if (victimId === undefined) {
      return reject(world, player.id, 'no_weapon_slot', cost);
    }
  }
  if (player.points < cost) {
    return reject(world, player.id, 'insufficient_points', cost);
  }

  let next = charge(world, player, cost);
  let replaced: WeaponKind | null = null;
  if (victimId !== undefined) {
    replaced = world.weapons.find((w) => w.id === victimId)?.kind ?? null;
    next = removeWeapon(next, player.id, victimId);
  }
  const bought = giveWeapon(next, player.id, wallBuy.weaponKind, balance);
  return accept(bought.world, player.id, { kind: 'weapon', weaponKind: wallBuy.weaponKind, replaced }, cost);
}

/** Arma que se reemplaza al comprar otra: la activa si no es la predeterminada, si no la última extra. */
function replaceableWeapon(player: Player): EntityId | undefined {
  const extras = player.weaponIds.filter((id) => id !== player.defaultWeaponId);
  if (player.activeWeaponId !== null && extras.includes(player.activeWeaponId)) {
    return player.activeWeaponId;
  }
  return extras.at(-1);
}

/**
 * Valida y aplica una compra (requisitos 4.3 y 4.4). Si se rechaza, el mundo no cambia y el evento
 * `purchase_result` lleva el motivo para mostrarlo en la interfaz.
 */
export function purchase(
  world: World,
  playerId: EntityId,
  target: PurchaseTarget,
  balance: Balance = BALANCE,
): StepResult {
  const player = findPlayer(world, playerId);
  if (!player) {
    return reject(world, playerId, 'not_found', null);
  }
  if (!player.alive) {
    return reject(world, playerId, 'player_dead', null);
  }
  return target.kind === 'barrier'
    ? buyBarrier(world, player, target.barrierId, balance)
    : buyFromWall(world, player, target.wallBuyId, balance);
}
