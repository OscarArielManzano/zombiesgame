import * as pc from 'playcanvas';
import type { BarrierSnapshot, WallBuySnapshot } from '../../application/snapshot';
import type { EntityId } from '../../domain/world/types';
import { addBox, boxCenterAndSize } from './entity-utils';
import type { LabMaterials } from './materials';

/** Tamaño del cubo que marca un wall-buy, en metros. */
const WALL_BUY_SIZE = 0.5;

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

/**
 * Marcas de wall-buy: un cubo del color del arma en el punto de compra. Son provisionales; el
 * texto con el nombre y el precio llega con el HUD.
 */
export class WallBuyViews {
  private readonly parent: pc.Entity;
  private readonly materials: LabMaterials;
  private readonly views = new Map<EntityId, pc.Entity>();

  constructor(parent: pc.Entity, materials: LabMaterials) {
    this.parent = parent;
    this.materials = materials;
  }

  sync(wallBuys: readonly WallBuySnapshot[]): void {
    for (const wallBuy of wallBuys) {
      if (this.views.has(wallBuy.id)) {
        continue;
      }
      const view = addBox(
        this.parent,
        `wall-buy-${String(wallBuy.id)}`,
        this.materials.wallBuy(wallBuy.weaponKind),
        wallBuy.position,
        { x: WALL_BUY_SIZE, y: WALL_BUY_SIZE, z: WALL_BUY_SIZE },
      );
      this.views.set(wallBuy.id, view);
    }
  }
}
