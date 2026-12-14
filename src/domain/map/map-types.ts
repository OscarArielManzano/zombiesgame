import type { Aabb, Vec3, WeaponKind } from '../world/types';

/**
 * Definición de un mapa como datos estáticos (design.md, sección 4). El dominio la convierte en un
 * `World` y el renderer la usa para dibujar la geometría fija. Unidades en metros, Y hacia arriba.
 */

/** Tipo de volumen sólido. Solo cambia cómo se dibuja: todos bloquean el paso y las balas. */
export type SolidKind = 'wall' | 'bench' | 'shelf' | 'desk';

export interface MapSolid {
  readonly kind: SolidKind;
  readonly box: Aabb;
}

export interface MapZone {
  readonly name: string;
  /** Interior de la zona. Sirve para dibujar el suelo, el techo y la luz. */
  readonly interior: Aabb;
  /** La zona inicial empieza abierta. Las demás se abren al comprar una barrera. */
  readonly startsOpen: boolean;
  readonly spawnPoints: readonly Vec3[];
}

export interface MapBarrier {
  /** Índices en `zones` de las dos zonas que conecta. */
  readonly zoneA: number;
  readonly zoneB: number;
  readonly bounds: Aabb;
}

export interface MapWallBuy {
  /** Índice en `zones`. */
  readonly zone: number;
  readonly weaponKind: WeaponKind;
  readonly position: Vec3;
}

/** Letrero en una pared. La pared y su orientación se deducen de la posición. */
export interface MapSign {
  readonly text: string;
  readonly subtitle?: string;
  readonly position: Vec3;
  /** Ancho del letrero en metros. El alto es la cuarta parte. */
  readonly width: number;
  /** Color del texto y del marco, en CSS. */
  readonly color: string;
}

export interface MapDefinition {
  readonly name: string;
  readonly ceilingHeight: number;
  /** Rectángulo en XZ que cubre todo el mapa. Se usa para generar el grid de navegación. */
  readonly bounds: Aabb;
  readonly solids: readonly MapSolid[];
  readonly zones: readonly MapZone[];
  readonly barriers: readonly MapBarrier[];
  readonly wallBuys: readonly MapWallBuy[];
  readonly signs: readonly MapSign[];
  /** Dónde aparece el jugador, y hacia dónde mira (yaw en radianes). */
  readonly playerSpawn: { readonly position: Vec3; readonly yaw: number };
}
