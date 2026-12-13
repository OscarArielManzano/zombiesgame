import { BALANCE, type Balance } from '../config/balance';
import type { DomainEvent, StepResult } from '../events';
import type { Player, World } from './types';

/** Aplica daño a un jugador. Reinicia el contador de regeneración (requisito 2.3). */
export function damagePlayer(player: Player, damage: number): { readonly player: Player; readonly downed: boolean } {
  if (!player.alive || damage <= 0) {
    return { player, downed: false };
  }
  const health = Math.max(0, player.health - damage);
  const alive = health > 0;
  return { player: { ...player, health, alive, secondsSinceDamage: 0 }, downed: !alive };
}

/** Regenera la vida de los jugadores vivos que llevan `regenDelay` segundos sin recibir daño. */
export function regenerateHealth(world: World, dt: number, balance: Balance = BALANCE): World {
  const { regenDelay, regenPerSecond } = balance.player;
  return {
    ...world,
    players: world.players.map((p) => {
      if (!p.alive) {
        return p;
      }
      const secondsSinceDamage = p.secondsSinceDamage + dt;
      const health =
        secondsSinceDamage >= regenDelay ? Math.min(p.maxHealth, p.health + regenPerSecond * dt) : p.health;
      return { ...p, secondsSinceDamage, health };
    }),
  };
}

/** Termina la partida cuando todos los jugadores han caído (requisito 1.6). */
export function checkGameOver(world: World): StepResult {
  if (world.gameOver || world.players.length === 0 || world.players.some((p) => p.alive)) {
    return { world, events: [] };
  }
  const events: DomainEvent[] = [{ type: 'game_over', wave: world.wave.number }];
  return { world: { ...world, gameOver: true }, events };
}
