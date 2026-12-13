import { fireWeapon, startReload } from '../../domain/combat/combat';
import { BALANCE, type Balance } from '../../domain/config/balance';
import { purchase } from '../../domain/economy/economy';
import type { DomainEvent, StepResult } from '../../domain/events';
import { setPlayerControl } from '../../domain/simulation';
import type { World } from '../../domain/world/types';
import type { Command } from '../commands/commands';

/** Aplica un comando al mundo. Traduce el comando a la función de dominio correspondiente. */
export function applyCommand(world: World, command: Command, balance: Balance = BALANCE): StepResult {
  switch (command.type) {
    case 'move':
      return {
        world: setPlayerControl(
          world,
          command.playerId,
          { forward: command.forward, right: command.right, sprint: command.sprint },
          command.yaw,
          command.pitch,
        ),
        events: [],
      };
    case 'fire':
      return fireWeapon(
        world,
        command.playerId,
        command.weaponId,
        { x: command.dirX, y: command.dirY, z: command.dirZ },
        balance,
      );
    case 'reload':
      return startReload(world, command.playerId, command.weaponId, balance);
    case 'buy':
      return purchase(world, command.playerId, command.target, balance);
  }
}

/**
 * Sesión de juego: guarda el `World` y es la única entrada de acciones del jugador
 * (design.md, sección 7, punto 6). En un jugador el comando se aplica en local; en multijugador el
 * mismo comando irá a la autoridad. El bucle de tick fijo se añade en la tarea 1.11.
 */
export class GameSession {
  private world: World;
  private readonly balance: Balance;
  private pendingEvents: DomainEvent[] = [];

  constructor(world: World, balance: Balance = BALANCE) {
    this.world = world;
    this.balance = balance;
  }

  /** Estado actual. Es de solo lectura: los cambios entran por `submit`. */
  get state(): World {
    return this.world;
  }

  submit(command: Command): void {
    const result = applyCommand(this.world, command, this.balance);
    this.world = result.world;
    this.pendingEvents.push(...result.events);
  }

  /** Devuelve los eventos acumulados desde la última llamada y los borra. */
  drainEvents(): readonly DomainEvent[] {
    const events = this.pendingEvents;
    this.pendingEvents = [];
    return events;
  }
}
