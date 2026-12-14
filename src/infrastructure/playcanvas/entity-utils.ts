import * as pc from 'playcanvas';
import type { Aabb, Vec3 } from '../../domain/world/types';

export interface BoxOptions {
  readonly castShadows?: boolean;
  readonly receiveShadows?: boolean;
}

/** Añade como hijo de `parent` una caja de 1x1x1 centrada, escalada a `size`. */
export function addBox(
  parent: pc.Entity,
  name: string,
  material: pc.Material,
  center: Vec3,
  size: Vec3,
  options: BoxOptions = {},
): pc.Entity {
  const entity = new pc.Entity(name);
  entity.addComponent('render', {
    type: 'box',
    material,
    castShadows: options.castShadows ?? false,
    receiveShadows: options.receiveShadows ?? false,
  });
  entity.setLocalPosition(center.x, center.y, center.z);
  entity.setLocalScale(size.x, size.y, size.z);
  parent.addChild(entity);
  return entity;
}

/** Centro y tamaño de una caja alineada con los ejes. */
export function boxCenterAndSize(box: Aabb): { readonly center: Vec3; readonly size: Vec3 } {
  return {
    center: {
      x: (box.min.x + box.max.x) / 2,
      y: (box.min.y + box.max.y) / 2,
      z: (box.min.z + box.max.z) / 2,
    },
    size: {
      x: box.max.x - box.min.x,
      y: box.max.y - box.min.y,
      z: box.max.z - box.min.z,
    },
  };
}
