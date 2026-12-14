import * as pc from 'playcanvas';
import type { MapDefinition, MapSign, MapSolid } from '../../domain/map/map-types';
import { hash2 } from './procedural-textures';
import { addQuad, createQuadMesh } from './box-mesh';
import { addBox, boxCenterAndSize } from './entity-utils';
import { createLabelTexture } from './label-texture';
import type { LabMaterials } from './materials';
import { wallFacing } from './wall-facing';

/** Cuánto se separa un letrero de la pared para no parpadear con ella, en metros. */
const WALL_OFFSET = 0.02;

/** Material de un letrero: la imagen sirve de color y de luz propia, para que se lea con poca luz. */
export function createSignMaterial(texture: pc.Texture, glow: number): pc.StandardMaterial {
  const material = new pc.StandardMaterial();
  material.diffuseMap = texture;
  material.emissiveMap = texture;
  material.emissive = new pc.Color(1, 1, 1);
  material.emissiveIntensity = glow;
  material.useMetalness = true;
  material.gloss = 0.6;
  material.update();
  return material;
}

export interface DecorResources {
  /** Todo lo creado que hay que destruir al terminar. */
  readonly disposables: { destroy(): void }[];
}

function addSign(
  parent: pc.Entity,
  device: pc.GraphicsDevice,
  sign: MapSign,
  solids: readonly MapSolid[],
  resources: DecorResources,
): void {
  const facing = wallFacing(
    sign.position,
    solids.map((s) => s.box),
  );
  if (!facing) {
    return;
  }
  const height = sign.width / 4;
  const texture = createLabelTexture(device, {
    title: sign.text,
    ...(sign.subtitle === undefined ? {} : { subtitle: sign.subtitle }),
    color: sign.color,
    width: 512,
    height: 128,
  });
  const material = createSignMaterial(texture, 0.55);
  // Con normal (nx, 0, nz), la derecha de quien mira es (nz, 0, -nx).
  const mesh = createQuadMesh(device, [facing.nz, 0, -facing.nx], [0, 1, 0], sign.width, height);
  addQuad(parent, `sign-${sign.text}`, mesh, material, {
    x: sign.position.x + facing.nx * WALL_OFFSET,
    y: sign.position.y,
    z: sign.position.z + facing.nz * WALL_OFFSET,
  });
  resources.disposables.push(texture, material, mesh);
}

/** Objetos sobre los muebles: pantallas, matraces y botes de muestras. Deterministas por posición. */
function addProps(parent: pc.Entity, solids: readonly MapSolid[], materials: LabMaterials): void {
  for (const [index, solid] of solids.entries()) {
    const { center, size } = boxCenterAndSize(solid.box);
    const top = solid.box.max.y;
    const alongX = size.x >= size.z;
    const long = alongX ? size.x : size.z;
    const roll = (n: number): number => hash2(index, n, 17);

    if (solid.kind === 'bench') {
      // Una pantalla en un extremo, mirando hacia el lado largo del banco, y matraces repartidos.
      const end = long / 2 - 0.45;
      const screenAt = { x: center.x + (alongX ? -end : 0), z: center.z + (alongX ? 0 : -end) };
      addBox(parent, 'monitor-stand', materials.pipe, { x: screenAt.x, y: top + 0.09, z: screenAt.z }, { x: 0.08, y: 0.18, z: 0.08 }, { castShadows: true });
      addBox(parent, 'monitor', materials.screen, { x: screenAt.x, y: top + 0.36, z: screenAt.z }, alongX ? { x: 0.04, y: 0.34, z: 0.52 } : { x: 0.52, y: 0.34, z: 0.04 }, { castShadows: true });
      for (let i = 0; i < 4; i++) {
        const along = -long / 2 + 0.9 + (long - 1.6) * ((i + roll(i)) / 4);
        const px = center.x + (alongX ? along : (roll(i + 9) - 0.5) * 0.4);
        const pz = center.z + (alongX ? (roll(i + 9) - 0.5) * 0.4 : along);
        const height = 0.16 + 0.12 * roll(i + 3);
        addFlask(parent, materials, px, top, pz, height);
      }
    } else if (solid.kind === 'shelf') {
      // Botes con una muestra luminosa en lo alto de cada estantería.
      const count = Math.max(3, Math.round(long / 0.5));
      for (let i = 0; i < count; i++) {
        const along = -long / 2 + 0.3 + ((long - 0.6) * i) / Math.max(1, count - 1);
        addFlask(parent, materials, center.x + (alongX ? along : 0), top, center.z + (alongX ? 0 : along), 0.26 + 0.1 * roll(i));
      }
    } else if (solid.kind === 'desk') {
      addBox(parent, 'monitor-stand', materials.pipe, { x: center.x - 0.5, y: top + 0.1, z: center.z }, { x: 0.08, y: 0.2, z: 0.08 }, { castShadows: true });
      addBox(parent, 'monitor', materials.screen, { x: center.x - 0.5, y: top + 0.42, z: center.z }, { x: 0.6, y: 0.38, z: 0.04 }, { castShadows: true });
      addBox(parent, 'keyboard', materials.gun, { x: center.x - 0.5, y: top + 0.015, z: center.z + 0.28 }, { x: 0.44, y: 0.03, z: 0.14 }, { castShadows: true });
    }
  }
}

function addFlask(parent: pc.Entity, materials: LabMaterials, x: number, baseY: number, z: number, height: number): void {
  const glass = new pc.Entity('flask');
  glass.addComponent('render', { type: 'cylinder', material: materials.glass, castShadows: false, receiveShadows: false });
  glass.setLocalPosition(x, baseY + height / 2, z);
  glass.setLocalScale(0.13, height, 0.13);
  parent.addChild(glass);
  const liquid = new pc.Entity('liquid');
  liquid.addComponent('render', { type: 'cylinder', material: materials.liquid, castShadows: false, receiveShadows: false });
  liquid.setLocalPosition(x, baseY + height * 0.35, z);
  liquid.setLocalScale(0.1, height * 0.6, 0.1);
  parent.addChild(liquid);
}

/**
 * Decoración fija del laboratorio: letreros en las paredes (ver `MapDefinition.signs`) y objetos
 * sobre los muebles. No afecta a la jugabilidad. Devuelve los recursos para destruirlos al terminar.
 */
export function buildDecor(
  root: pc.Entity,
  device: pc.GraphicsDevice,
  map: MapDefinition,
  materials: LabMaterials,
): DecorResources {
  const resources: DecorResources = { disposables: [] };
  for (const sign of map.signs) {
    addSign(root, device, sign, map.solids, resources);
  }
  addProps(root, map.solids, materials);
  return resources;
}
