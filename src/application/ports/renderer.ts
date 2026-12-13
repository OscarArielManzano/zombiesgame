import type { Snapshot } from '../snapshot';

/** Dibuja el estado del juego. Lo implementa la capa de infraestructura (PlayCanvas). */
export interface Renderer {
  /** Sincroniza la escena con el estado del snapshot. Solo lee. */
  render(snapshot: Snapshot): void;
  /** Libera los recursos de la escena. */
  dispose(): void;
}
