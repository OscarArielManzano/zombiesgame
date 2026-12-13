import type { DomainEvent } from '../../domain/events';

/** Reproduce efectos de sonido a partir de eventos de dominio (disparos, recargas, compras...). */
export interface AudioPort {
  play(events: readonly DomainEvent[]): void;
}
