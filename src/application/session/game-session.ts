import { fireWeapon, startReload, switchWeapon } from '../../domain/combat/combat';
import { BALANCE, type Balance } from '../../domain/config/balance';
import { purchase } from '../../domain/economy/economy';
import type { DomainEvent, StepResult } from '../../domain/events';
import { setPlayerControl, tick } from '../../domain/simulation';
import type { World } from '../../domain/world/types';
import type { Command } from '../commands/commands';
import type { Clock } from '../ports/clock';
import { createSnapshot, type Snapshot } from '../snapshot';

/** Frecuencia de la simulación (requisito 10.5). */
export const TICK_RATE = 60;
/** Duración de un tick, en segundos. */
export const TICK_DT = 1 / TICK_RATE;
/**
 * Tiempo máximo que una llamada a `update` recupera, en segundos. Si el navegador se pausa
 * (pestaña en segundo plano), la simulación no ejecuta miles de ticks de golpe al volver.
 */
export const MAX_CATCH_UP_SECONDS = 0.25;

/** Margen para que la suma de pasos en coma flotante no pierda un tick por redondeo. */
const EPSILON = 1e-9;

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
    case 'switch_weapon':
      return switchWeapon(world, command.playerId, command.weaponId);
    case 'buy':
      return purchase(world, command.playerId, command.target, balance);
  }
}

/** Función que recibe el snapshot y los eventos de cada tick. */
export type SessionListener = (snapshot: Snapshot, events: readonly DomainEvent[]) => void;

/**
 * Sesión de juego: guarda el `World`, recibe las acciones del jugador con `submit` y avanza la
 * simulación a paso fijo de 60 Hz con `update` (design.md, secciones 5 y 7).
 *
 * En un jugador el comando se aplica en local. En multijugador el mismo comando irá a la autoridad.
 * Tras cada tick publica un `Snapshot` de solo lectura y los eventos que se produjeron, incluidos
 * los de los comandos recibidos desde el tick anterior.
 */
export class GameSession {
  private world: World;
  /** Mundo antes del último tick. Es inmutable, así que guardarlo no cuesta una copia. */
  private previousWorld: World;
  private readonly balance: Balance;
  private readonly clock: Clock;
  private readonly listeners = new Set<SessionListener>();
  private pendingEvents: DomainEvent[] = [];
  private lastTime: number;
  private accumulator = 0;

  constructor(world: World, clock: Clock, balance: Balance = BALANCE) {
    this.world = world;
    this.previousWorld = world;
    this.clock = clock;
    this.balance = balance;
    this.lastTime = clock.now();
  }

  /** Estado actual del mundo. Es de solo lectura: los cambios entran por `submit` y `update`. */
  get state(): World {
    return this.world;
  }

  /** Snapshot del estado actual. */
  get snapshot(): Snapshot {
    return createSnapshot(this.world);
  }

  /**
   * Descarta el tiempo transcurrido hasta ahora. Se llama al reanudar tras una pausa: sin esto, la
   * sesión intentaría recuperar el tiempo parado (hasta `MAX_CATCH_UP_SECONDS`) de golpe.
   */
  resync(): void {
    const now = this.clock.now();
    if (Number.isFinite(now)) {
      this.lastTime = now;
      this.accumulator = 0;
    }
  }

  /** Fracción del tick siguiente que ya ha transcurrido, de 0 a 1. */
  get alpha(): number {
    return Math.min(1, Math.max(0, this.accumulator / TICK_DT));
  }

  /**
   * Snapshot para dibujar: igual que `snapshot`, pero con las posiciones interpoladas entre el tick
   * anterior y el actual según `alpha`. Se llama una vez por frame desde el bucle principal.
   */
  get renderSnapshot(): Snapshot {
    return createSnapshot(this.world, { previous: this.previousWorld, alpha: this.alpha });
  }

  /** Registra un oyente de ticks. Devuelve la función que lo da de baja. */
  subscribe(listener: SessionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Aplica un comando de inmediato. Sus eventos se publican con el siguiente tick. */
  submit(command: Command): void {
    const result = applyCommand(this.world, command, this.balance);
    this.world = result.world;
    this.pendingEvents.push(...result.events);
  }

  /**
   * Avanza la simulación hasta el tiempo actual del reloj, en ticks de `TICK_DT`. Devuelve cuántos
   * ticks ejecutó. Se llama una vez por frame desde el bucle principal.
   */
  update(): number {
    const now = this.clock.now();
    if (!Number.isFinite(now)) {
      return 0;
    }
    const elapsed = Math.min(Math.max(0, now - this.lastTime), MAX_CATCH_UP_SECONDS);
    this.lastTime = now;
    this.accumulator += elapsed;

    let ticks = 0;
    while (this.accumulator + EPSILON >= TICK_DT) {
      this.accumulator = Math.max(0, this.accumulator - TICK_DT);
      this.step();
      ticks += 1;
    }
    return ticks;
  }

  private step(): void {
    const result = tick(this.world, TICK_DT, this.balance);
    this.previousWorld = this.world;
    this.world = result.world;
    const events = this.pendingEvents.length === 0 ? result.events : [...this.pendingEvents, ...result.events];
    this.pendingEvents = [];
    if (this.listeners.size === 0) {
      return;
    }
    const snapshot = createSnapshot(this.world);
    for (const listener of this.listeners) {
      listener(snapshot, events);
    }
  }
}
