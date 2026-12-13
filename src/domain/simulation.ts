import { updateZombies } from './ai/zombie-ai';
import { updateWeapons } from './combat/combat';
import { BALANCE, type Balance } from './config/balance';
import type { DomainEvent, StepResult } from './events';
import { MAX_PITCH, sanitizeInput } from './movement/movement';
import { movePlayers } from './movement/movement';
import { updateWaves } from './waves/waves';
import { checkGameOver, regenerateHealth } from './world/health';
import { findPlayer, replacePlayer } from './world/world';
import type { EntityId, PlayerInput, World } from './world/types';

/**
 * Avanza la simulación `dt` segundos: armas, movimiento, IA, vida, oleadas y fin de partida.
 * Es una función pura: con el mismo mundo y el mismo `dt` el resultado es idéntico.
 */
export function tick(world: World, dt: number, balance: Balance = BALANCE): StepResult {
  if (world.gameOver) {
    return { world, events: [] };
  }
  const events: DomainEvent[] = [];
  let next = updateWeapons(world, dt, balance);
  next = movePlayers(next, dt, balance);

  const ai = updateZombies(next, dt, balance);
  events.push(...ai.events);
  next = regenerateHealth(ai.world, dt, balance);

  const waves = updateWaves(next, dt, balance);
  events.push(...waves.events);

  const end = checkGameOver(waves.world);
  events.push(...end.events);

  return { world: { ...end.world, tick: end.world.tick + 1 }, events };
}

/** Actualiza la intención de movimiento y la mirada de un jugador. Valores no finitos se ignoran. */
export function setPlayerControl(
  world: World,
  playerId: EntityId,
  input: PlayerInput,
  yaw: number,
  pitch: number,
): World {
  const player = findPlayer(world, playerId);
  if (!player?.alive) {
    return world;
  }
  return replacePlayer(world, {
    ...player,
    input: sanitizeInput(input),
    yaw: Number.isFinite(yaw) ? yaw : player.yaw,
    pitch: Number.isFinite(pitch) ? Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch)) : player.pitch,
  });
}

export type { StepResult };
