import * as pc from 'playcanvas';
import type { MapDefinition } from '../../domain/map/map-types';
import { addBox, boxCenterAndSize } from './entity-utils';
import type { LabMaterials } from './materials';

/** Grosor del suelo y del techo, en metros. */
const SLAB = 0.2;
/** Luz ambiente. Alta a propósito mientras no hay iluminación horneada (fase 4). */
const AMBIENT = new pc.Color(0.34, 0.36, 0.4);

/**
 * Geometría provisional del laboratorio, generada desde la definición del mapa (tarea 2.2,
 * requisito 8.5): suelo y luz por zona, techo con tubos fluorescentes, y una caja por cada
 * pared y mueble. Las barreras y los wall-buys no se dibujan aquí: cambian durante la partida y
 * los dibuja el renderer a partir del snapshot.
 *
 * La iluminación es provisional: luz ambiente y una luz puntual por zona, sin sombras.
 */
export function buildMapGeometry(app: pc.AppBase, map: MapDefinition, materials: LabMaterials): pc.Entity {
  const root = new pc.Entity(`map-${map.name}`);
  app.scene.ambientLight = AMBIENT;

  const whole = boxCenterAndSize(map.bounds);

  // Suelo base bajo todo el mapa, para que las puertas entre zonas tampoco queden sin suelo.
  addBox(
    root,
    'base-floor',
    materials.baseFloor,
    { x: whole.center.x, y: -SLAB * 1.5, z: whole.center.z },
    { x: whole.size.x, y: SLAB, z: whole.size.z },
  );
  // Un solo techo cubre el mapa. Desde dentro solo se ve su cara inferior.
  addBox(
    root,
    'ceiling',
    materials.ceiling,
    { x: whole.center.x, y: map.ceilingHeight + SLAB / 2, z: whole.center.z },
    { x: whole.size.x, y: SLAB, z: whole.size.z },
  );

  for (const [index, zone] of map.zones.entries()) {
    const { center, size } = boxCenterAndSize(zone.interior);
    addBox(root, `floor-${zone.name}`, materials.floor(index), { x: center.x, y: -SLAB / 2, z: center.z }, { x: size.x, y: SLAB, z: size.z });

    // Dos tubos fluorescentes a lo largo de la zona.
    const alongX = size.x >= size.z;
    for (const offset of [-0.25, 0.25]) {
      addBox(
        root,
        `strip-${zone.name}`,
        materials.lightStrip,
        {
          x: center.x + (alongX ? 0 : offset * size.x),
          y: map.ceilingHeight - 0.03,
          z: center.z + (alongX ? offset * size.z : 0),
        },
        alongX ? { x: size.x * 0.5, y: 0.06, z: 0.25 } : { x: 0.25, y: 0.06, z: size.z * 0.5 },
      );
    }

    const light = new pc.Entity(`light-${zone.name}`);
    light.addComponent('light', {
      type: 'omni',
      color: new pc.Color(0.9, 0.95, 1),
      intensity: 1.2,
      range: Math.max(size.x, size.z) * 0.9,
      castShadows: false,
    });
    light.setLocalPosition(center.x, map.ceilingHeight - 0.5, center.z);
    root.addChild(light);
  }

  for (const [index, solid] of map.solids.entries()) {
    const { center, size } = boxCenterAndSize(solid.box);
    addBox(root, `${solid.kind}-${String(index)}`, materials.solid(solid.kind), center, size);
  }

  app.root.addChild(root);
  return root;
}
