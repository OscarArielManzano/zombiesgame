import type { DomainEvent } from '../domain/events';
import type { EntityId } from '../domain/world/types';

export interface PlayerResult {
  readonly playerId: EntityId;
  readonly kills: number;
  /** Muertes con un impacto en la cabeza. */
  readonly headshots: number;
  /** Puntos ganados en toda la partida, sin restar lo gastado en compras. */
  readonly pointsEarned: number;
}

/** Lo que muestra la pantalla de resultados (requisito 1.6). */
export interface MatchResult {
  /** Oleada en la que terminó la partida. */
  readonly wave: number;
  readonly durationSeconds: number;
  readonly players: readonly PlayerResult[];
}

interface Counters {
  kills: number;
  headshots: number;
  pointsEarned: number;
}

/**
 * Cuenta lo que hace cada jugador a partir de los eventos de dominio. Los puntos que se muestran son
 * los ganados en total y no el saldo, porque el saldo baja al comprar puertas y armas.
 */
export class MatchStats {
  private readonly counters = new Map<EntityId, Counters>();

  constructor(playerIds: readonly EntityId[]) {
    for (const id of playerIds) {
      this.counters.set(id, { kills: 0, headshots: 0, pointsEarned: 0 });
    }
  }

  record(events: readonly DomainEvent[]): void {
    for (const event of events) {
      if (event.type === 'hit') {
        const c = this.counters.get(event.playerId);
        if (c) {
          c.pointsEarned += event.points;
        }
      } else if (event.type === 'kill') {
        const c = this.counters.get(event.playerId);
        if (c) {
          c.kills += 1;
          c.headshots += event.headshot ? 1 : 0;
          c.pointsEarned += event.points;
        }
      }
    }
  }

  result(wave: number, durationSeconds: number): MatchResult {
    return {
      wave,
      durationSeconds,
      players: [...this.counters].map(([playerId, c]) => ({ playerId, ...c })),
    };
  }
}
