import type { DomainEvent } from '../../domain/events';
import type { Snapshot } from '../snapshot';

/** Dibuja el estado del juego. Lo implementa la capa de infraestructura (PlayCanvas). */
export interface Renderer {
  /** Sincroniza la escena con el estado del snapshot. Solo lee. */
  render(snapshot: Snapshot): void;
  /**
   * Recibe los eventos de cada tick para los efectos que duran un instante y no se deducen del
   * estado, como el retroceso del arma o el fogonazo.
   */
  handleEvents(events: readonly DomainEvent[]): void;
  /** Libera los recursos de la escena. */
  dispose(): void;
}
