import * as pc from 'playcanvas';
import type { WeaponKind } from '../../domain/world/types';
import { addBox } from './entity-utils';
import type { LabMaterials } from './materials';
import { WEAPON_VIEW } from './weapon-view-config';

interface WeaponModel {
  readonly root: pc.Entity;
  readonly flash: pc.Entity;
}

type Part = readonly [
  name: string,
  material: 'metal' | 'grip',
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  /** Inclinación opcional alrededor de X, en grados. */
  tilt?: number,
];

/**
 * Piezas de cada arma: nombre, material, centro y tamaño en metros. Son modelos provisionales de
 * cajas, reconocibles por la silueta. Los modelos finales llegan en la fase 4.
 */
const PARTS: Readonly<Record<WeaponKind, readonly Part[]>> = {
  glock18: [
    ['slide', 'metal', 0, 0.03, -0.08, 0.045, 0.05, 0.24],
    ['frame', 'grip', 0, -0.005, -0.06, 0.04, 0.03, 0.2],
    ['grip', 'grip', 0, -0.075, 0.03, 0.042, 0.12, 0.06, 12],
    ['magazine-ext', 'metal', 0, -0.15, 0.05, 0.03, 0.06, 0.04, 12],
  ],
  shotgun: [
    ['barrel', 'metal', 0, 0.03, -0.36, 0.04, 0.04, 0.72],
    ['tube', 'metal', 0, -0.015, -0.3, 0.035, 0.035, 0.5],
    ['pump', 'grip', 0, -0.015, -0.3, 0.07, 0.06, 0.2],
    ['receiver', 'metal', 0, 0.005, 0.04, 0.06, 0.09, 0.26],
    ['stock', 'grip', 0, -0.03, 0.26, 0.05, 0.1, 0.18],
  ],
  smg: [
    ['body', 'metal', 0, 0, 0, 0.055, 0.09, 0.34],
    ['barrel', 'metal', 0, 0.02, -0.26, 0.03, 0.03, 0.2],
    ['magazine', 'metal', 0, -0.13, -0.03, 0.035, 0.17, 0.05],
    ['grip', 'grip', 0, -0.1, 0.1, 0.045, 0.11, 0.05, 10],
    ['stock', 'metal', 0, 0, 0.24, 0.03, 0.05, 0.14],
  ],
  assault_rifle: [
    ['body', 'metal', 0, 0, -0.02, 0.06, 0.1, 0.5],
    ['barrel', 'metal', 0, 0.025, -0.45, 0.03, 0.03, 0.34],
    ['handguard', 'grip', 0, 0, -0.3, 0.07, 0.08, 0.24],
    ['magazine', 'metal', 0, -0.14, -0.05, 0.04, 0.18, 0.06, 8],
    ['sight', 'metal', 0, 0.075, -0.08, 0.03, 0.04, 0.12],
    ['stock', 'grip', 0, -0.015, 0.3, 0.05, 0.1, 0.2],
  ],
};

const WEAPON_KINDS = Object.keys(PARTS) as WeaponKind[];

/**
 * Los cuatro modelos de arma en primera persona (tarea 2.6). Se crean una vez y solo se enseña el
 * del arma activa. Cada modelo tiene un fogonazo en la boca del cañón que se enciende al disparar.
 */
export class WeaponModels {
  private readonly models = new Map<WeaponKind, WeaponModel>();
  private visible: WeaponKind | null = null;

  constructor(parent: pc.Entity, materials: LabMaterials) {
    for (const kind of WEAPON_KINDS) {
      const root = new pc.Entity(`weapon-${kind}`);
      for (const [name, material, x, y, z, sx, sy, sz, tilt] of PARTS[kind]) {
        const part = addBox(
          root,
          name,
          material === 'metal' ? materials.gun : materials.gunGrip,
          { x, y, z },
          { x: sx, y: sy, z: sz },
        );
        if (tilt !== undefined) {
          part.setLocalEulerAngles(tilt, 0, 0);
        }
      }
      const size = WEAPON_VIEW[kind].flashSize;
      const flash = addBox(
        root,
        'muzzle-flash',
        materials.muzzleFlash,
        { x: 0, y: 0.03, z: WEAPON_VIEW[kind].muzzleZ - size / 2 },
        { x: size, y: size, z: size },
      );
      flash.enabled = false;
      root.enabled = false;
      parent.addChild(root);
      this.models.set(kind, { root, flash });
    }
  }

  /** Enseña el modelo de `kind` y esconde los demás. */
  show(kind: WeaponKind): void {
    if (this.visible === kind) {
      return;
    }
    for (const [k, model] of this.models) {
      model.root.enabled = k === kind;
      model.flash.enabled = false;
    }
    this.visible = kind;
  }

  /** Enciende o apaga el fogonazo del arma visible. */
  setFlash(on: boolean): void {
    if (this.visible === null) {
      return;
    }
    const model = this.models.get(this.visible);
    if (model) {
      model.flash.enabled = on;
    }
  }
}
