import * as pc from 'playcanvas';
import type { BarrierSnapshot, WallBuySnapshot } from '../../application/snapshot';
import type { Aabb, EntityId, WeaponKind } from '../../domain/world/types';
import { addQuad, createQuadMesh } from './box-mesh';
import { createSignMaterial } from './decor';
import { addBox, boxCenterAndSize } from './entity-utils';
import { createLabelTexture } from './label-texture';
import type { LabMaterials } from './materials';
import { wallFacing } from './wall-facing';

/** Color del marco y del texto de la placa de cada arma. */
const PLAQUE_COLORS: Readonly<Record<WeaponKind, string>> = {
  glock18: '#c9d3e6',
  shotgun: '#ff9a3c',
  smg: '#3fe0f0',
  assault_rifle: '#6bf06b',
};

/**
 * Barreras: un panel por barrera, visible mientras está cerrada. Se crean la primera vez que
 * aparecen en un snapshot y después solo se activan o desactivan (requisito 5.2).
 */
export class BarrierViews {
  private readonly parent: pc.Entity;
  private readonly materials: LabMaterials;
  private readonly views = new Map<EntityId, pc.Entity>();

  constructor(parent: pc.Entity, materials: LabMaterials) {
    this.parent = parent;
    this.materials = materials;
  }

  sync(barriers: readonly BarrierSnapshot[]): void {
    for (const barrier of barriers) {
      let view = this.views.get(barrier.id);
      if (!view) {
        const { center, size } = boxCenterAndSize({ min: barrier.min, max: barrier.max });
        view = addBox(this.parent, `barrier-${String(barrier.id)}`, this.materials.barrier, center, size);
        this.views.set(barrier.id, view);
      }
      view.enabled = !barrier.open;
    }
  }
}

/** Tamaño de la placa de un wall-buy, en metros. */
const PLAQUE_WIDTH = 1.1;
const PLAQUE_HEIGHT = 0.55;
/** Cuánto se separa la placa de la pared. */
const PLAQUE_OFFSET = 0.025;

/**
 * Placas de wall-buy: un cartel con el nombre del arma pegado a la pared y con luz propia, del color
 * del arma. La pared y la orientación se deducen de la posición (ver `wall-facing.ts`). El precio
 * no va en la placa porque cambia: la interfaz lo muestra al acercarse.
 */
export class WallBuyViews {
  private readonly parent: pc.Entity;
  private readonly device: pc.GraphicsDevice;
  private readonly solids: readonly Aabb[];
  private readonly names: Readonly<Record<WeaponKind, string>>;
  private readonly views = new Map<EntityId, pc.Entity>();
  private readonly owned: { destroy(): void }[] = [];

  constructor(
    parent: pc.Entity,
    device: pc.GraphicsDevice,
    solids: readonly Aabb[],
    names: Readonly<Record<WeaponKind, string>>,
  ) {
    this.parent = parent;
    this.device = device;
    this.solids = solids;
    this.names = names;
  }

  sync(wallBuys: readonly WallBuySnapshot[]): void {
    for (const wallBuy of wallBuys) {
      if (this.views.has(wallBuy.id)) {
        continue;
      }
      const facing = wallFacing(wallBuy.position, this.solids);
      if (!facing) {
        continue;
      }
      const color = PLAQUE_COLORS[wallBuy.weaponKind];
      const texture = createLabelTexture(this.device, {
        title: this.names[wallBuy.weaponKind].toUpperCase(),
        subtitle: 'ARMAS · pulsa E',
        color,
        width: 512,
        height: 256,
      });
      const material = createSignMaterial(texture, 0.8);
      const mesh = createQuadMesh(this.device, [facing.nz, 0, -facing.nx], [0, 1, 0], PLAQUE_WIDTH, PLAQUE_HEIGHT);
      const view = addQuad(this.parent, `wall-buy-${String(wallBuy.id)}`, mesh, material, {
        x: wallBuy.position.x + facing.nx * PLAQUE_OFFSET,
        y: wallBuy.position.y,
        z: wallBuy.position.z + facing.nz * PLAQUE_OFFSET,
      });
      this.views.set(wallBuy.id, view);
      this.owned.push(texture, material, mesh);
    }
  }

  dispose(): void {
    for (const item of this.owned) {
      item.destroy();
    }
    this.owned.length = 0;
  }
}
