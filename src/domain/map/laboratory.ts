import type { Aabb, Vec3, WeaponKind } from '../world/types';
import type { MapBarrier, MapDefinition, MapSign, MapSolid, MapWallBuy, MapZone, SolidKind } from './map-types';

/**
 * Laboratorio del MVP: 3 zonas en fila, unidas por 2 barreras (requisitos 5.1, 5.3 y 8.5).
 *
 *   Vista desde arriba. X hacia la derecha, Z hacia abajo. El jugador empieza abajo mirando hacia -Z.
 *
 *                 z=-9.5  +-------------------------+==========================+
 *                         |  Sala de experimentos   B2  Almacén de muestras    |
 *                 z=2.5   |      (zona 2)           |        (zona 3)          |
 *                         +-----------B1------------+==========================+
 *                 z=3     |  Recepción (zona 1)     |
 *                 z=14    +-------------------------+
 *
 * Los pasillos y las puertas miden al menos 1,5 m, porque el grid de navegación de los zombies
 * marca como bloqueada cualquier celda en la que su cuerpo (0,6 m) toque una pared.
 * Las medidas son provisionales y se ajustarán cuando haya planos.
 */

const WALL_HEIGHT = 3.2;
const WALL_BUY_HEIGHT = 1.2;

const solid = (kind: SolidKind, x0: number, z0: number, x1: number, z1: number, height: number): MapSolid => ({
  kind,
  box: { min: { x: x0, y: 0, z: z0 }, max: { x: x1, y: height, z: z1 } },
});

const wall = (x0: number, z0: number, x1: number, z1: number): MapSolid => solid('wall', x0, z0, x1, z1, WALL_HEIGHT);

const rect = (x0: number, z0: number, x1: number, z1: number, height: number): Aabb => ({
  min: { x: x0, y: 0, z: z0 },
  max: { x: x1, y: height, z: z1 },
});

const at = (x: number, z: number): Vec3 => ({ x, y: 0, z });

const wallBuy = (zone: number, weaponKind: WeaponKind, x: number, z: number): MapWallBuy => ({
  zone,
  weaponKind,
  position: { x, y: WALL_BUY_HEIGHT, z },
});

const ZONES: readonly MapZone[] = [
  {
    name: 'Recepción',
    interior: rect(-6, 3, 6, 14, WALL_HEIGHT),
    startsOpen: true,
    spawnPoints: [at(-5, 4.5), at(5, 4.5)],
  },
  {
    name: 'Sala de experimentos',
    interior: rect(-10, -9, 10, 2.5, WALL_HEIGHT),
    startsOpen: false,
    spawnPoints: [at(-9, -8), at(0, -8), at(9, -8)],
  },
  {
    name: 'Almacén de muestras',
    interior: rect(10.5, -9, 22, 0, WALL_HEIGHT),
    startsOpen: false,
    spawnPoints: [at(21.3, -8), at(15.5, -1)],
  },
];

const BARRIERS: readonly MapBarrier[] = [
  // Puerta de la recepción a la sala de experimentos.
  { zoneA: 0, zoneB: 1, bounds: rect(-1.5, 2.5, 1.5, 3, WALL_HEIGHT) },
  // Puerta de la sala de experimentos al almacén.
  { zoneA: 1, zoneB: 2, bounds: rect(10, -6, 10.5, -3, WALL_HEIGHT) },
];

const SOLIDS: readonly MapSolid[] = [
  // Recepción.
  wall(-6.5, 14, 6.5, 14.5),
  wall(-6.5, 3, -6, 14),
  wall(6, 3, 6.5, 14),
  solid('desk', -2, 8, 2, 9, 1.1),
  // Pared entre la recepción y la sala de experimentos, con el hueco de la puerta en x de -1,5 a 1,5.
  wall(-10.5, 2.5, -1.5, 3),
  wall(1.5, 2.5, 10.5, 3),
  // Sala de experimentos.
  wall(-10.5, -9.5, -10, 3),
  wall(-10.5, -9.5, 10.5, -9),
  wall(10, -9.5, 10.5, -6),
  wall(10, -3, 10.5, 3),
  solid('bench', -7, -6, -3, -5, 1),
  solid('bench', 3, -6, 7, -5, 1),
  solid('bench', -2, -1, 2, 0, 1),
  // Almacén de muestras.
  wall(10.5, -9.5, 22.5, -9),
  wall(10.5, 0, 22.5, 0.5),
  wall(22, -9.5, 22.5, 0.5),
  solid('shelf', 13, -8.5, 14.2, -4.5, 2.2),
  solid('shelf', 17, -8.5, 18.2, -4.5, 2.2),
  solid('shelf', 19.5, -4, 20.7, -1.5, 2.2),
];

const WALL_BUYS: readonly MapWallBuy[] = [
  // Zona 1: munición de la Glock 18, el arma predeterminada.
  wallBuy(0, 'glock18', -5.9, 8),
  // Zona 2: escopeta y subfusil.
  wallBuy(1, 'shotgun', -4, -8.9),
  wallBuy(1, 'smg', 4, -8.9),
  // Zona 3: fusil de asalto y munición de la Glock 18.
  wallBuy(2, 'assault_rifle', 21.9, -4.5),
  wallBuy(2, 'glock18', 16, -8.9),
];

const sign = (text: string, x: number, y: number, z: number, width: number, color: string, subtitle?: string): MapSign =>
  subtitle === undefined ? { text, position: { x, y, z }, width, color } : { text, subtitle, position: { x, y, z }, width, color };

const WARNING = '#f2b705';
const SIGNS: readonly MapSign[] = [
  sign('RECEPCIÓN', -5.9, 2.35, 11, 2.6, '#7fd6ff', 'Laboratorio de investigación'),
  sign('ACCESO RESTRINGIDO', 3.4, 2.3, 3.05, 1.9, WARNING, 'Solo personal autorizado'),
  sign('SALA DE EXPERIMENTOS', 0, 2.45, -8.9, 3.2, '#7fd6ff', 'Nivel 2'),
  sign('ACCESO RESTRINGIDO', 9.9, 2.3, -1.2, 1.9, WARNING, 'Riesgo biológico'),
  sign('ALMACÉN DE MUESTRAS', 21.9, 2.45, -6.9, 3.2, '#7fd6ff', 'Nivel 3'),
];

export const LABORATORY: MapDefinition = {
  name: 'Laboratorio',
  ceilingHeight: WALL_HEIGHT,
  bounds: rect(-11, -10, 23, 15, WALL_HEIGHT),
  solids: SOLIDS,
  zones: ZONES,
  barriers: BARRIERS,
  wallBuys: WALL_BUYS,
  signs: SIGNS,
  playerSpawn: { position: at(0, 12.5), yaw: 0 },
};
