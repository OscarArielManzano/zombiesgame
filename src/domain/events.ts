import type { EntityId, WeaponKind, World } from './world/types';

/** Lo que se compró, para mostrarlo en la interfaz. */
export type PurchaseItem =
  | { readonly kind: 'barrier'; readonly barrierId: EntityId }
  | { readonly kind: 'weapon'; readonly weaponKind: WeaponKind; readonly replaced: WeaponKind | null }
  | { readonly kind: 'ammo'; readonly weaponKind: WeaponKind };

/** Motivo de rechazo de una compra (requisito 4.4). */
export type PurchaseFailure =
  | 'not_found'
  | 'player_dead'
  | 'too_far'
  | 'insufficient_points'
  | 'already_open'
  | 'ammo_full'
  /** Ya lleva el máximo de armas y no tiene ninguna que se pueda reemplazar. */
  | 'no_weapon_slot';

/** Eventos de dominio: datos, no llamadas a otras capas (design.md, sección 4). */
export type DomainEvent =
  | { readonly type: 'shot'; readonly playerId: EntityId; readonly weaponId: EntityId; readonly weaponKind: WeaponKind }
  | { readonly type: 'reload_start'; readonly playerId: EntityId; readonly weaponId: EntityId }
  | { readonly type: 'weapon_switched'; readonly playerId: EntityId; readonly weaponId: EntityId; readonly weaponKind: WeaponKind }
  | {
      readonly type: 'hit';
      readonly playerId: EntityId;
      readonly zombieId: EntityId;
      readonly damage: number;
      readonly headshot: boolean;
      /** Puntos que da el impacto, sin contar los de la muerte si la hay. */
      readonly points: number;
    }
  | {
      readonly type: 'kill';
      readonly playerId: EntityId;
      readonly zombieId: EntityId;
      readonly headshot: boolean;
      readonly points: number;
    }
  | { readonly type: 'zombie_attack'; readonly zombieId: EntityId; readonly playerId: EntityId; readonly damage: number }
  | { readonly type: 'player_down'; readonly playerId: EntityId }
  | { readonly type: 'wave_start'; readonly wave: number }
  | { readonly type: 'wave_end'; readonly wave: number }
  | {
      readonly type: 'purchase_result';
      readonly playerId: EntityId;
      readonly success: true;
      readonly item: PurchaseItem;
      readonly cost: number;
    }
  | {
      readonly type: 'purchase_result';
      readonly playerId: EntityId;
      readonly success: false;
      readonly reason: PurchaseFailure;
      /** Coste de la compra, si se conoce. Sirve para mostrar cuántos puntos faltan. */
      readonly cost: number | null;
    }
  | { readonly type: 'game_over'; readonly wave: number };

/** Resultado de una función de dominio: el mundo nuevo y los eventos que produjo. */
export interface StepResult {
  readonly world: World;
  readonly events: readonly DomainEvent[];
}

export function unchanged(world: World): StepResult {
  return { world, events: [] };
}
