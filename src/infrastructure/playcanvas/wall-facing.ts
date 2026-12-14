import type { Aabb, Vec3 } from '../../domain/world/types';

/** Distancia máxima a la que una pared cuenta como "la pared de este punto", en metros. */
const MAX_DISTANCE = 0.6;

export interface WallFacing {
  /** Normal horizontal de la pared, apuntando hacia la sala. */
  readonly nx: number;
  readonly nz: number;
  /** Distancia del punto a la pared. */
  readonly distance: number;
}

interface Candidate {
  readonly nx: number;
  readonly nz: number;
  readonly distance: number;
}

/**
 * Pared sobre la que está un punto y hacia dónde mira su superficie. Sirve para pegar una placa o un
 * letrero a una pared sin que el mapa tenga que decir su orientación: se busca la cara vertical más
 * cercana de los sólidos y se devuelve su normal, que apunta hacia el punto. Devuelve null si no hay
 * ninguna a menos de 0,6 m.
 */
export function wallFacing(position: Vec3, solids: readonly Aabb[]): WallFacing | null {
  let best: Candidate | null = null;
  const consider = (candidate: Candidate): void => {
    if (candidate.distance <= MAX_DISTANCE && candidate.distance < (best?.distance ?? Infinity)) {
      best = candidate;
    }
  };

  for (const box of solids) {
    if (position.y < box.min.y || position.y > box.max.y) {
      continue;
    }
    const insideX = position.x >= box.min.x - 0.05 && position.x <= box.max.x + 0.05;
    const insideZ = position.z >= box.min.z - 0.05 && position.z <= box.max.z + 0.05;
    if (insideZ) {
      // Caras que miran hacia -X (el punto está a la izquierda de la caja) y hacia +X (a la derecha).
      if (position.x <= box.min.x + 0.05) {
        consider({ nx: -1, nz: 0, distance: Math.abs(box.min.x - position.x) });
      }
      if (position.x >= box.max.x - 0.05) {
        consider({ nx: 1, nz: 0, distance: Math.abs(position.x - box.max.x) });
      }
    }
    if (insideX) {
      if (position.z <= box.min.z + 0.05) {
        consider({ nx: 0, nz: -1, distance: Math.abs(box.min.z - position.z) });
      }
      if (position.z >= box.max.z - 0.05) {
        consider({ nx: 0, nz: 1, distance: Math.abs(position.z - box.max.z) });
      }
    }
  }
  return best;
}

/** Giro en grados alrededor de Y para que un plano que mira hacia +Z mire hacia (nx, nz). */
export function yawForNormal(nx: number, nz: number): number {
  return (Math.atan2(nx, nz) * 180) / Math.PI;
}
