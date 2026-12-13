import type { Command } from '../commands/commands';

/** Entrega las acciones del jugador local como comandos. Lo implementan teclado, ratón o red. */
export interface InputSource {
  /** Devuelve los comandos producidos desde la última llamada, en orden, y los descarta. */
  poll(): readonly Command[];
}
