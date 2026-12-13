import type { WeaponKind } from '../../domain/world/types';

/**
 * Cómo se ve y se siente cada arma en primera persona (requisito 2.2: cada arma tiene retroceso
 * propio). Es solo aspecto: el daño, la cadencia y la dispersión están en `domain/config/balance.ts`.
 * Unidades en metros y grados. El eje -Z apunta hacia delante.
 */
export interface WeaponViewConfig {
  /** Posición del arma respecto a la cámara en reposo. */
  readonly rest: { readonly x: number; readonly y: number; readonly z: number };
  /** Cuánto retrocede el arma hacia la cámara por disparo. */
  readonly kickBack: number;
  /** Cuánto sube el cañón por disparo. */
  readonly kickUp: number;
  /** Cuánto se levanta la cámara por disparo. Solo visual: no cambia hacia dónde se dispara. */
  readonly cameraKick: number;
  /** Rapidez con la que el arma vuelve a su sitio, en 1/s. Mayor es más rápido. */
  readonly recovery: number;
  /** Distancia de la boca del cañón al origen del arma, en -Z. Ahí aparece el fogonazo. */
  readonly muzzleZ: number;
  /** Tamaño del fogonazo. */
  readonly flashSize: number;
}

export const WEAPON_VIEW: Readonly<Record<WeaponKind, WeaponViewConfig>> = {
  // Pistola ligera: retroceso corto y rápido de recuperar.
  glock18: {
    rest: { x: 0.2, y: -0.2, z: -0.42 },
    kickBack: 0.045,
    kickUp: 5,
    cameraKick: 0.5,
    recovery: 14,
    muzzleZ: -0.2,
    flashSize: 0.07,
  },
  // Escopeta: patada fuerte y recuperación lenta.
  shotgun: {
    rest: { x: 0.2, y: -0.22, z: -0.4 },
    kickBack: 0.14,
    kickUp: 12,
    cameraKick: 1.8,
    recovery: 6,
    muzzleZ: -0.72,
    flashSize: 0.14,
  },
  // Subfusil: patada pequeña pero se acumula a 12 disparos por segundo.
  smg: {
    rest: { x: 0.2, y: -0.21, z: -0.42 },
    kickBack: 0.035,
    kickUp: 3.2,
    cameraKick: 0.35,
    recovery: 12,
    muzzleZ: -0.36,
    flashSize: 0.08,
  },
  // Fusil de asalto: patada media y firme.
  assault_rifle: {
    rest: { x: 0.2, y: -0.22, z: -0.4 },
    kickBack: 0.065,
    kickUp: 5.5,
    cameraKick: 0.8,
    recovery: 9,
    muzzleZ: -0.62,
    flashSize: 0.1,
  },
};
