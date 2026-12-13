import type { PurchaseFailure } from '../domain/events';
import type { WeaponKind } from '../domain/world/types';

/** Nombres de las armas para mostrar en pantalla. */
export const WEAPON_NAMES: Readonly<Record<WeaponKind, string>> = {
  glock18: 'Glock 18',
  shotgun: 'Escopeta',
  smg: 'Subfusil',
  assault_rifle: 'Fusil de asalto',
};

/**
 * Motivo de una compra rechazada, en una frase para el jugador (requisito 4.4).
 * `missingPoints` son los puntos que faltan, si se conocen.
 */
export function purchaseFailureText(reason: PurchaseFailure, missingPoints: number | null): string {
  switch (reason) {
    case 'insufficient_points':
      return missingPoints !== null && missingPoints > 0
        ? `Puntos insuficientes: te faltan ${String(missingPoints)}`
        : 'Puntos insuficientes';
    case 'ammo_full':
      return 'Ya tienes la munición al máximo';
    case 'already_open':
      return 'Esa puerta ya está abierta';
    case 'too_far':
      return 'Estás demasiado lejos';
    case 'no_weapon_slot':
      return 'No puedes llevar más armas';
    case 'player_dead':
      return 'No puedes comprar estando caído';
    case 'not_found':
      return 'No hay nada que comprar aquí';
  }
}
