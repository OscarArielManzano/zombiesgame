import * as pc from 'playcanvas';
import type { MapDefinition, MapZone } from '../../domain/map/map-types';
import type { Aabb, Vec3 } from '../../domain/world/types';
import { addTexturedAabb, addTexturedBox } from './box-mesh';
import { addBox, boxCenterAndSize } from './entity-utils';
import { LabMaterials } from './materials';

/** Grosor del suelo y del techo, en metros. */
const SLAB = 0.2;
/** Luz ambiente de relleno. Baja: la luz de verdad viene de los tubos y de la linterna. */
const AMBIENT = new pc.Color(0.05, 0.055, 0.065);
/** Intensidad de la luz de entorno que se refleja en el metal. */
const ENVIRONMENT_INTENSITY = 0.55;
/** Niebla: oscurece lo lejano y da profundidad. */
const FOG_COLOR = new pc.Color(0.02, 0.025, 0.03);
const FOG_DENSITY = 0.03;

export interface MapGeometryOptions {
  /** Atlas de iluminación del entorno (ver `environment.ts`). */
  readonly environment: pc.Texture;
}

/** Lado de la sala, en el que se pone una tubería o un letrero. */
const tubeLength = (zone: MapZone): { alongX: boolean; length: number } => {
  const size = boxCenterAndSize(zone.interior).size;
  return { alongX: size.x >= size.z, length: Math.max(size.x, size.z) };
};

function addCeilingPipes(root: pc.Entity, zone: MapZone, ceilingHeight: number, material: pc.Material): void {
  const { center, size } = boxCenterAndSize(zone.interior);
  const { alongX, length } = tubeLength(zone);
  for (const side of [-1, 1]) {
    const pipe = new pc.Entity(`pipe-${zone.name}`);
    pipe.addComponent('render', { type: 'cylinder', material, castShadows: true, receiveShadows: true });
    const offset = (alongX ? size.z : size.x) / 2 - 0.35;
    pipe.setLocalPosition(
      center.x + (alongX ? 0 : side * offset),
      ceilingHeight - 0.3,
      center.z + (alongX ? side * offset : 0),
    );
    pipe.setLocalScale(0.16, length - 0.4, 0.16);
    // El cilindro de PlayCanvas va a lo largo de Y: se tumba para que siga el eje largo.
    pipe.setLocalEulerAngles(alongX ? 0 : 90, 0, alongX ? 90 : 0);
    root.addChild(pipe);
  }
}

/**
 * Geometría provisional del laboratorio, generada desde la definición del mapa (requisitos 8.2,
 * 8.3 y 8.5): suelo, techo y paredes con texturas PBR a escala del mundo, tubos fluorescentes que
 * iluminan de verdad, tuberías, niebla y reflejos de entorno. Las barreras, los wall-buys y los
 * efectos cambian durante la partida y los dibuja el renderer a partir del snapshot.
 *
 * Iluminación: luz ambiente baja y una luz puntual por zona, sin sombras, más la linterna del
 * jugador, que es la única luz dinámica con sombra (ver `flashlight.ts`).
 */
export function buildMapGeometry(
  app: pc.AppBase,
  map: MapDefinition,
  materials: LabMaterials,
  options: MapGeometryOptions,
): pc.Entity {
  const root = new pc.Entity(`map-${map.name}`);
  const device = app.graphicsDevice;

  const scene = app.scene;
  scene.ambientLight = AMBIENT;
  scene.envAtlas = options.environment;
  scene.skyboxIntensity = ENVIRONMENT_INTENSITY;
  scene.fog.type = pc.FOG_EXP2;
  scene.fog.color = FOG_COLOR;
  scene.fog.density = FOG_DENSITY;

  const tile = (kind: Parameters<typeof LabMaterials.tileMeters>[0]): number => LabMaterials.tileMeters(kind);
  const whole = boxCenterAndSize(map.bounds);

  // Suelo base bajo todo el mapa, para que las puertas entre zonas tampoco queden sin suelo.
  addTexturedBox(
    root,
    device,
    'base-floor',
    materials.baseFloor,
    { x: whole.center.x, y: -SLAB * 1.5, z: whole.center.z },
    { x: whole.size.x, y: SLAB, z: whole.size.z },
    { tileMeters: tile('concrete'), castShadows: false },
  );
  // Un solo techo cubre el mapa. No proyecta sombra: la linterna iluminaría la cara de abajo.
  addTexturedBox(
    root,
    device,
    'ceiling',
    materials.ceiling,
    { x: whole.center.x, y: map.ceilingHeight + SLAB / 2, z: whole.center.z },
    { x: whole.size.x, y: SLAB, z: whole.size.z },
    { tileMeters: tile('ceiling'), castShadows: false },
  );

  for (const [index, zone] of map.zones.entries()) {
    const { center, size } = boxCenterAndSize(zone.interior);
    addTexturedBox(
      root,
      device,
      `floor-${zone.name}`,
      materials.floor(index),
      { x: center.x, y: -SLAB / 2, z: center.z },
      { x: size.x, y: SLAB, z: size.z },
      { tileMeters: tile('tiles'), castShadows: false },
    );

    // Dos tubos fluorescentes a lo largo de la zona, con una luz bajo cada uno.
    const { alongX, length } = tubeLength(zone);
    for (const offset of [-0.25, 0.25]) {
      const tubeCenter: Vec3 = {
        x: center.x + (alongX ? 0 : offset * size.x),
        y: map.ceilingHeight - 0.03,
        z: center.z + (alongX ? offset * size.z : 0),
      };
      addBox(
        root,
        `strip-${zone.name}`,
        materials.lightStrip,
        tubeCenter,
        alongX ? { x: size.x * 0.5, y: 0.06, z: 0.25 } : { x: 0.25, y: 0.06, z: size.z * 0.5 },
      );
      const light = new pc.Entity(`light-${zone.name}`);
      light.addComponent('light', {
        type: 'omni',
        color: new pc.Color(0.82, 0.92, 1),
        intensity: 1.15,
        range: Math.min(14, length * 0.55),
        castShadows: false,
      });
      light.setLocalPosition(tubeCenter.x, map.ceilingHeight - 0.5, tubeCenter.z);
      root.addChild(light);
    }

    addCeilingPipes(root, zone, map.ceilingHeight, materials.pipe);
  }

  for (const [index, solid] of map.solids.entries()) {
    addTexturedAabb(root, device, `${solid.kind}-${String(index)}`, materials.solid(solid.kind), solid.box, {
      tileMeters: tile(LabMaterials.solidSurface(solid.kind)),
    });
  }

  app.root.addChild(root);
  return root;
}

/** Caja de la zona que contiene un punto, o undefined. Sirve para colocar decoración por zona. */
export function zoneAt(map: MapDefinition, position: Vec3): MapZone | undefined {
  return map.zones.find((zone) => insideXZ(zone.interior, position));
}

function insideXZ(box: Aabb, p: Vec3): boolean {
  return p.x >= box.min.x && p.x <= box.max.x && p.z >= box.min.z && p.z <= box.max.z;
}
