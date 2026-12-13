import * as pc from 'playcanvas';
import type { WeaponKind } from '../../domain/world/types';
import type { SolidKind } from '../../domain/map/map-types';

type Rgb = readonly [number, number, number];

interface MaterialOptions {
  readonly metalness?: number;
  readonly gloss?: number;
  readonly emissive?: Rgb;
  readonly opacity?: number;
}

function standardMaterial(name: string, color: Rgb, options: MaterialOptions = {}): pc.StandardMaterial {
  const material = new pc.StandardMaterial();
  material.name = name;
  material.diffuse = new pc.Color(color[0], color[1], color[2]);
  material.useMetalness = true;
  material.metalness = options.metalness ?? 0;
  material.gloss = options.gloss ?? 0.4;
  if (options.emissive) {
    material.emissive = new pc.Color(options.emissive[0], options.emissive[1], options.emissive[2]);
  }
  if (options.opacity !== undefined) {
    material.opacity = options.opacity;
    material.blendType = pc.BLEND_NORMAL;
  }
  material.update();
  return material;
}

/** Colores de las placas de wall-buy, uno por arma. */
const WEAPON_COLORS: Readonly<Record<WeaponKind, Rgb>> = {
  glock18: [0.75, 0.75, 0.8],
  shotgun: [0.95, 0.5, 0.1],
  smg: [0.1, 0.8, 0.9],
  assault_rifle: [0.3, 0.9, 0.3],
};

/**
 * Materiales provisionales del laboratorio: colores planos con algo de brillo. Los materiales PBR
 * con texturas propias llegan en la fase 4 (requisito 8.2).
 */
export class LabMaterials {
  readonly floors: readonly pc.StandardMaterial[];
  readonly baseFloor = standardMaterial('base-floor', [0.12, 0.12, 0.13]);
  readonly ceiling = standardMaterial('ceiling', [0.22, 0.22, 0.24], { gloss: 0.1 });
  readonly lightStrip = standardMaterial('light-strip', [1, 1, 0.95], { emissive: [1, 1, 0.92] });
  readonly barrier = standardMaterial('barrier', [0.9, 0.3, 0.08], {
    emissive: [0.35, 0.08, 0.02],
    opacity: 0.8,
  });
  readonly zombieBody = standardMaterial('zombie-body', [0.32, 0.45, 0.3], { gloss: 0.2 });
  readonly zombieHead = standardMaterial('zombie-head', [0.55, 0.65, 0.45], { gloss: 0.25 });
  readonly zombieArm = standardMaterial('zombie-arm', [0.4, 0.52, 0.34], { gloss: 0.2 });
  // Sin mapa de entorno, un metal muy brillante se ve negro. Se deja poco metálico para que se lean las piezas.
  readonly gun = standardMaterial('gun', [0.32, 0.34, 0.38], { metalness: 0.15, gloss: 0.55 });
  /** Plástico o culata de las armas. */
  readonly gunGrip = standardMaterial('gun-grip', [0.42, 0.3, 0.2], { gloss: 0.25 });
  readonly muzzleFlash = standardMaterial('muzzle-flash', [1, 0.85, 0.4], { emissive: [1, 0.8, 0.3] });

  private readonly solids: Readonly<Record<SolidKind, pc.StandardMaterial>> = {
    wall: standardMaterial('wall', [0.62, 0.65, 0.68], { metalness: 0.5, gloss: 0.45 }),
    bench: standardMaterial('bench', [0.15, 0.5, 0.55], { metalness: 0.3, gloss: 0.5 }),
    shelf: standardMaterial('shelf', [0.35, 0.4, 0.5], { metalness: 0.6, gloss: 0.4 }),
    desk: standardMaterial('desk', [0.55, 0.45, 0.35], { gloss: 0.3 }),
  };

  private readonly wallBuys: Readonly<Record<WeaponKind, pc.StandardMaterial>>;

  constructor() {
    // Cada zona tiene un tono de suelo distinto para orientarse mientras no hay texturas.
    this.floors = [
      standardMaterial('floor-reception', [0.6, 0.6, 0.62], { gloss: 0.6 }),
      standardMaterial('floor-experiments', [0.45, 0.55, 0.62], { gloss: 0.6 }),
      standardMaterial('floor-storage', [0.5, 0.58, 0.48], { gloss: 0.5 }),
    ];
    const entries = (Object.keys(WEAPON_COLORS) as WeaponKind[]).map((kind) => {
      const [r, g, b] = WEAPON_COLORS[kind];
      return [kind, standardMaterial(`wall-buy-${kind}`, [r, g, b], { emissive: [r * 0.6, g * 0.6, b * 0.6] })] as const;
    });
    this.wallBuys = Object.fromEntries(entries) as Record<WeaponKind, pc.StandardMaterial>;
  }

  solid(kind: SolidKind): pc.StandardMaterial {
    return this.solids[kind];
  }

  floor(zoneIndex: number): pc.StandardMaterial {
    return this.floors[zoneIndex % this.floors.length] ?? this.baseFloor;
  }

  wallBuy(kind: WeaponKind): pc.StandardMaterial {
    return this.wallBuys[kind];
  }

  destroy(): void {
    const all = [
      ...this.floors,
      this.baseFloor,
      this.ceiling,
      this.lightStrip,
      this.barrier,
      this.zombieBody,
      this.zombieHead,
      this.zombieArm,
      this.gun,
      this.gunGrip,
      this.muzzleFlash,
      ...Object.values(this.solids),
      ...Object.values(this.wallBuys),
    ];
    for (const material of all) {
      material.destroy();
    }
  }
}
