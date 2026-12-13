import type { PurchaseTarget } from '../../domain/economy/economy';
import type { EntityId } from '../../domain/world/types';

/**
 * Acciones del jugador como datos planos y serializables (design.md, secciones 5 y 7).
 * Ninguna contiene funciones. En multijugador se envían tal cual a la autoridad.
 */

/** Intención de movimiento y mirada. Se mantiene hasta el siguiente `move`. */
export interface MoveCommand {
  readonly type: 'move';
  readonly playerId: EntityId;
  /** -1 a 1. */
  readonly forward: number;
  /** -1 a 1. */
  readonly right: number;
  readonly sprint: boolean;
  readonly yaw: number;
  readonly pitch: number;
}

export interface FireCommand {
  readonly type: 'fire';
  readonly playerId: EntityId;
  readonly weaponId: EntityId;
  readonly dirX: number;
  readonly dirY: number;
  readonly dirZ: number;
}

export interface ReloadCommand {
  readonly type: 'reload';
  readonly playerId: EntityId;
  readonly weaponId: EntityId;
}

export interface SwitchWeaponCommand {
  readonly type: 'switch_weapon';
  readonly playerId: EntityId;
  readonly weaponId: EntityId;
}

export interface BuyCommand {
  readonly type: 'buy';
  readonly playerId: EntityId;
  readonly target: PurchaseTarget;
}

export type Command = MoveCommand | FireCommand | ReloadCommand | SwitchWeaponCommand | BuyCommand;
