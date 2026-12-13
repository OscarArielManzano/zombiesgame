import type { BodySize } from '../config/balance';
import { aabbOverlapXZ } from '../math/vec3';
import type { Aabb, Barrier, EntityId, NavGrid, Vec3, World } from '../world/types';

export interface NavGridOptions {
  /** Rectángulo del mapa en XZ. Se usan x y z de min y max. */
  readonly bounds: Aabb;
  readonly cellSize: number;
  /** Cuerpo del agente. Una celda está bloqueada si el cuerpo, centrado en ella, toca una pared. */
  readonly agent: BodySize;
}

/**
 * Genera el grid de navegación desde las paredes y barreras del mapa (requisito 7.1).
 * Supone un solo piso con el suelo en y = 0: solo cuentan las paredes que cruzan la altura del agente.
 */
export function buildNavGrid(walls: readonly Aabb[], barriers: readonly Barrier[], options: NavGridOptions): NavGrid {
  const { bounds, cellSize, agent } = options;
  const width = Math.max(1, Math.ceil((bounds.max.x - bounds.min.x) / cellSize));
  const depth = Math.max(1, Math.ceil((bounds.max.z - bounds.min.z) / cellSize));
  const relevantWalls = walls.filter((w) => w.min.y < agent.height && w.max.y > 0);
  const blocked: boolean[] = [];
  const barrierAt: EntityId[] = [];

  for (let cz = 0; cz < depth; cz++) {
    for (let cx = 0; cx < width; cx++) {
      const centerX = bounds.min.x + (cx + 0.5) * cellSize;
      const centerZ = bounds.min.z + (cz + 0.5) * cellSize;
      const footprint: Aabb = {
        min: { x: centerX - agent.halfWidth, y: 0, z: centerZ - agent.halfWidth },
        max: { x: centerX + agent.halfWidth, y: agent.height, z: centerZ + agent.halfWidth },
      };
      blocked.push(relevantWalls.some((w) => aabbOverlapXZ(footprint, w)));
      const barrier = barriers.find((b) => aabbOverlapXZ(footprint, b.bounds));
      barrierAt.push(barrier ? barrier.id : 0);
    }
  }

  return { originX: bounds.min.x, originZ: bounds.min.z, cellSize, width, depth, blocked, barrierAt };
}

/** Índice de la celda que contiene `position`, o -1 si está fuera del grid. */
export function cellIndexAt(grid: NavGrid, position: Vec3): number {
  const cx = Math.floor((position.x - grid.originX) / grid.cellSize);
  const cz = Math.floor((position.z - grid.originZ) / grid.cellSize);
  if (cx < 0 || cz < 0 || cx >= grid.width || cz >= grid.depth) {
    return -1;
  }
  return cz * grid.width + cx;
}

/** Centro de una celda, a la altura del suelo. */
export function cellCenter(grid: NavGrid, index: number): Vec3 {
  const cx = index % grid.width;
  const cz = Math.floor(index / grid.width);
  return {
    x: grid.originX + (cx + 0.5) * grid.cellSize,
    y: 0,
    z: grid.originZ + (cz + 0.5) * grid.cellSize,
  };
}

/** Función de paso: una celda es transitable si no tiene pared ni una barrera cerrada (requisito 7.3). */
export function passableCells(world: World, grid: NavGrid): (index: number) => boolean {
  const closed = new Set(world.barriers.filter((b) => !b.open).map((b) => b.id));
  return (index) => {
    if (grid.blocked[index] !== false) {
      return false;
    }
    const barrierId = grid.barrierAt[index] ?? 0;
    return barrierId === 0 || !closed.has(barrierId);
  };
}
