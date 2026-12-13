import { BALANCE, type Balance } from '../domain/config/balance';
import type { PurchaseTarget } from '../domain/economy/economy';
import { distancePointAabbXZ, distanceXZ } from '../domain/math/vec3';
import type { WeaponKind } from '../domain/world/types';
import type { PlayerSnapshot, Snapshot } from './snapshot';

/** Qué se vendería al jugador si pulsa comprar. */
export type PurchaseOffer =
  | { readonly kind: 'barrier'; readonly cost: number }
  | { readonly kind: 'weapon'; readonly weaponKind: WeaponKind; readonly cost: number; readonly replaces: boolean }
  | { readonly kind: 'ammo'; readonly weaponKind: WeaponKind; readonly cost: number };

export interface NearbyPurchase {
  /** Comando de compra que corresponde a esta oferta. */
  readonly target: PurchaseTarget;
  readonly offer: PurchaseOffer;
  readonly distance: number;
}

/**
 * Barrera cerrada o wall-buy más cercano dentro del alcance de compra, o null (requisito 4.3).
 * Lo usan la tecla de comprar, para saber qué comprar, y el HUD, para avisar de qué hay al alcance.
 * Las reglas de la compra las valida el dominio: esto solo elige el objetivo y describe la oferta.
 */
export function findNearbyPurchase(
  snapshot: Snapshot,
  player: PlayerSnapshot,
  balance: Balance = BALANCE,
): NearbyPurchase | null {
  const range = balance.player.buyRange;
  let best: NearbyPurchase | null = null;

  for (const barrier of snapshot.barriers) {
    if (barrier.open) {
      continue;
    }
    const distance = distancePointAabbXZ(player.position, { min: barrier.min, max: barrier.max });
    if (distance <= range && distance < (best?.distance ?? Infinity)) {
      best = {
        target: { kind: 'barrier', barrierId: barrier.id },
        offer: { kind: 'barrier', cost: barrier.cost },
        distance,
      };
    }
  }

  for (const wallBuy of snapshot.wallBuys) {
    const distance = distanceXZ(player.position, wallBuy.position);
    if (distance > range || distance >= (best?.distance ?? Infinity)) {
      continue;
    }
    const stats = balance.weapons[wallBuy.weaponKind];
    const owned = player.weapons.some((w) => w.kind === wallBuy.weaponKind);
    best = {
      target: { kind: 'wall_buy', wallBuyId: wallBuy.id },
      offer: owned
        ? { kind: 'ammo', weaponKind: wallBuy.weaponKind, cost: stats.ammoCost }
        : {
            kind: 'weapon',
            weaponKind: wallBuy.weaponKind,
            cost: stats.wallBuyCost,
            replaces: player.weapons.length >= balance.player.maxWeapons,
          },
      distance,
    };
  }

  return best;
}
