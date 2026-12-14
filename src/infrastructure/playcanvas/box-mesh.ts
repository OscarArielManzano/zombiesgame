import * as pc from 'playcanvas';
import type { Aabb, Vec3 } from '../../domain/world/types';
import { buildBoxGeometry, buildQuadGeometry, type BoxGeometryData } from './box-geometry';

function meshFromData(device: pc.GraphicsDevice, data: BoxGeometryData): pc.Mesh {
  const geometry = new pc.Geometry();
  geometry.positions = data.positions;
  geometry.normals = data.normals;
  geometry.uvs = data.uvs;
  geometry.tangents = data.tangents;
  geometry.indices = data.indices;
  return pc.Mesh.fromGeometry(device, geometry);
}

/** Crea la malla de una caja con UV a escala del mundo. */
export function createBoxMesh(device: pc.GraphicsDevice, center: Vec3, size: Vec3, tileMeters: number, unitUv = false): pc.Mesh {
  return meshFromData(device, buildBoxGeometry(center, size, tileMeters, unitUv));
}

/** Crea la malla de un cuadrilátero plano. Ver `buildQuadGeometry` para la orientación. */
export function createQuadMesh(
  device: pc.GraphicsDevice,
  right: readonly [number, number, number],
  up: readonly [number, number, number],
  width: number,
  height: number,
): pc.Mesh {
  return meshFromData(device, buildQuadGeometry(right, up, width, height));
}

/** Añade a `parent` un cuadrilátero con la malla dada, colocado en `position`. */
export function addQuad(parent: pc.Entity, name: string, mesh: pc.Mesh, material: pc.Material, position: Vec3): pc.Entity {
  const entity = new pc.Entity(name);
  entity.addComponent('render', {
    meshInstances: [new pc.MeshInstance(mesh, material)],
    castShadows: false,
    receiveShadows: false,
  });
  entity.setLocalPosition(position.x, position.y, position.z);
  parent.addChild(entity);
  return entity;
}

export interface TexturedBoxOptions {
  readonly tileMeters: number;
  readonly castShadows?: boolean;
  readonly receiveShadows?: boolean;
  /** UV de 0 a 1 en cada cara, en lugar de a escala del mundo. */
  readonly unitUv?: boolean;
}

/**
 * Añade a `parent` una caja con UV a escala del mundo. Los vértices están en coordenadas del mundo
 * alrededor de `center`, así que `parent` no debe estar movido ni escalado.
 */
export function addTexturedBox(
  parent: pc.Entity,
  device: pc.GraphicsDevice,
  name: string,
  material: pc.Material,
  center: Vec3,
  size: Vec3,
  options: TexturedBoxOptions,
): pc.Entity {
  const mesh = createBoxMesh(device, center, size, options.tileMeters, options.unitUv ?? false);
  const entity = new pc.Entity(name);
  entity.addComponent('render', {
    meshInstances: [new pc.MeshInstance(mesh, material)],
    castShadows: options.castShadows ?? true,
    receiveShadows: options.receiveShadows ?? true,
  });
  entity.setLocalPosition(center.x, center.y, center.z);
  parent.addChild(entity);
  return entity;
}

/** Caja alineada con los ejes a partir de un `Aabb`. */
export function addTexturedAabb(
  parent: pc.Entity,
  device: pc.GraphicsDevice,
  name: string,
  material: pc.Material,
  box: Aabb,
  options: TexturedBoxOptions,
): pc.Entity {
  const center = { x: (box.min.x + box.max.x) / 2, y: (box.min.y + box.max.y) / 2, z: (box.min.z + box.max.z) / 2 };
  const size = { x: box.max.x - box.min.x, y: box.max.y - box.min.y, z: box.max.z - box.min.z };
  return addTexturedBox(parent, device, name, material, center, size, options);
}
