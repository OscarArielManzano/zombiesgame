import * as pc from 'playcanvas';
import type { SolidKind } from '../../domain/map/map-types';
import type { WeaponKind } from '../../domain/world/types';
import { SURFACES, type SurfaceKind } from './procedural-textures';
import { surfaceTextures } from './surface-textures';

type Rgb = readonly [number, number, number];

interface PbrOptions {
  readonly surface: SurfaceKind;
  /** Color que multiplica el de la textura. */
  readonly tint?: Rgb;
  readonly metalness?: number;
  /** Multiplicador del mapa de brillo. */
  readonly gloss?: number;
  readonly bumpiness?: number;
  readonly emissive?: Rgb;
  readonly emissiveIntensity?: number;
}

/** Material PBR con las texturas de una superficie (ver `procedural-textures.ts`). */
function pbr(device: pc.GraphicsDevice, name: string, options: PbrOptions): pc.StandardMaterial {
  const maps = surfaceTextures(device).get(options.surface);
  const material = new pc.StandardMaterial();
  material.name = name;
  material.diffuseMap = maps.albedo;
  material.normalMap = maps.normal;
  material.bumpiness = options.bumpiness ?? 1;
  material.glossMap = maps.gloss;
  material.glossMapChannel = 'r';
  material.gloss = options.gloss ?? 1;
  material.useMetalness = true;
  material.metalness = options.metalness ?? 0;
  if (options.tint) {
    material.diffuse = new pc.Color(options.tint[0], options.tint[1], options.tint[2]);
  }
  if (options.emissive) {
    material.emissive = new pc.Color(options.emissive[0], options.emissive[1], options.emissive[2]);
    material.emissiveIntensity = options.emissiveIntensity ?? 1;
  }
  material.update();
  return material;
}

interface FlatOptions {
  readonly metalness?: number;
  readonly gloss?: number;
  readonly emissive?: Rgb;
  readonly emissiveIntensity?: number;
  readonly opacity?: number;
}

/** Material de color liso, para piezas pequeñas que no necesitan textura. */
function flat(name: string, color: Rgb, options: FlatOptions = {}): pc.StandardMaterial {
  const material = new pc.StandardMaterial();
  material.name = name;
  material.diffuse = new pc.Color(color[0], color[1], color[2]);
  material.useMetalness = true;
  material.metalness = options.metalness ?? 0;
  material.gloss = options.gloss ?? 0.4;
  if (options.emissive) {
    material.emissive = new pc.Color(options.emissive[0], options.emissive[1], options.emissive[2]);
    material.emissiveIntensity = options.emissiveIntensity ?? 1;
  }
  if (options.opacity !== undefined) {
    material.opacity = options.opacity;
    material.blendType = pc.BLEND_NORMAL;
    material.depthWrite = false;
  }
  material.update();
  return material;
}

/** Colores de las placas de wall-buy, uno por arma. */
const WEAPON_COLORS: Readonly<Record<WeaponKind, Rgb>> = {
  glock18: [0.75, 0.78, 0.85],
  shotgun: [0.95, 0.5, 0.1],
  smg: [0.1, 0.8, 0.9],
  assault_rifle: [0.3, 0.9, 0.3],
};

/** Tintes de las camisas de los zombis. Cada zombi usa uno según su ID. */
const SHIRT_TINTS: readonly Rgb[] = [
  [0.55, 0.62, 0.58],
  [0.62, 0.5, 0.42],
  [0.5, 0.52, 0.62],
  [0.6, 0.58, 0.48],
];

/** Sufijo del nombre que identifica el tinte de cada zona. */
const ZONE_FLOOR_TINTS: readonly Rgb[] = [
  [1, 1, 1],
  [0.82, 0.92, 1.05],
  [0.88, 1, 0.86],
];

/**
 * Materiales del laboratorio (tarea 4.3, requisito 8.2): PBR con las texturas generadas por
 * código. El tamaño de repetición de cada superficie está en `SURFACES`: las mallas con UV a
 * escala del mundo (ver `box-geometry.ts`) hacen que sea el mismo en todas las cajas.
 */
export class LabMaterials {
  readonly floors: readonly pc.StandardMaterial[];
  readonly baseFloor: pc.StandardMaterial;
  readonly ceiling: pc.StandardMaterial;
  readonly barrier: pc.StandardMaterial;
  readonly pipe: pc.StandardMaterial;
  readonly lightStrip = flat('light-strip', [1, 1, 0.95], { emissive: [1, 1, 0.92], emissiveIntensity: 2.2 });
  readonly screen = flat('screen', [0.05, 0.1, 0.12], { emissive: [0.2, 0.9, 0.8], emissiveIntensity: 1.4 });
  readonly glass = flat('glass', [0.55, 0.9, 0.85], { gloss: 0.95, opacity: 0.35 });
  readonly liquid = flat('liquid', [0.2, 0.9, 0.35], { emissive: [0.1, 0.8, 0.25], emissiveIntensity: 1.2, opacity: 0.7 });
  readonly zombieShirts: readonly pc.StandardMaterial[];
  readonly zombiePants: pc.StandardMaterial;
  readonly zombieSkin: pc.StandardMaterial;
  readonly gun: pc.StandardMaterial;
  readonly gunGrip: pc.StandardMaterial;
  readonly muzzleFlash = flat('muzzle-flash', [1, 0.85, 0.4], { emissive: [1, 0.8, 0.3], emissiveIntensity: 3 });
  readonly blood: pc.StandardMaterial;

  private readonly solids: Readonly<Record<SolidKind, pc.StandardMaterial>>;
  private readonly wallBuys: Readonly<Record<WeaponKind, pc.StandardMaterial>>;
  private readonly all: pc.Material[] = [];

  constructor(device: pc.GraphicsDevice) {
    this.floors = ZONE_FLOOR_TINTS.map((tint, i) => pbr(device, `floor-${String(i)}`, { surface: 'tiles', tint, gloss: 0.9 }));
    this.baseFloor = pbr(device, 'base-floor', { surface: 'concrete', tint: [0.5, 0.5, 0.5] });
    this.ceiling = pbr(device, 'ceiling', { surface: 'ceiling', tint: [0.95, 0.97, 1] });
    this.barrier = pbr(device, 'barrier', { surface: 'hazard', gloss: 0.8, emissive: [0.35, 0.25, 0.02], emissiveIntensity: 0.35 });
    this.pipe = pbr(device, 'pipe', { surface: 'steel', tint: [0.8, 0.85, 0.9], metalness: 0.5 });

    this.solids = {
      wall: pbr(device, 'wall', { surface: 'panels', tint: [0.93, 0.97, 1] }),
      bench: pbr(device, 'bench', { surface: 'bench', metalness: 0.2 }),
      shelf: pbr(device, 'shelf', { surface: 'steel', tint: [0.75, 0.82, 0.92], metalness: 0.4 }),
      desk: pbr(device, 'desk', { surface: 'wood' }),
    };

    this.zombieShirts = SHIRT_TINTS.map((tint, i) => pbr(device, `zombie-shirt-${String(i)}`, { surface: 'cloth', tint, gloss: 0.4 }));
    this.zombiePants = pbr(device, 'zombie-pants', { surface: 'cloth', tint: [0.28, 0.3, 0.36], gloss: 0.4 });
    this.zombieSkin = pbr(device, 'zombie-skin', { surface: 'flesh', tint: [0.8, 0.95, 0.75], gloss: 0.7 });

    // Poco metálico: un metal casi puro solo refleja el entorno, que es oscuro, y se ve negro.
    this.gun = pbr(device, 'gun', { surface: 'steel', tint: [0.62, 0.65, 0.7], metalness: 0.45, gloss: 0.8 });
    this.gunGrip = flat('gun-grip', [0.16, 0.15, 0.15], { gloss: 0.4 });

    this.blood = new pc.StandardMaterial();
    this.blood.name = 'blood';
    const bloodTexture = surfaceTextures(device).blood();
    this.blood.diffuseMap = bloodTexture;
    this.blood.opacityMap = bloodTexture;
    this.blood.opacityMapChannel = 'a';
    this.blood.blendType = pc.BLEND_NORMAL;
    this.blood.depthWrite = false;
    this.blood.useMetalness = true;
    this.blood.gloss = 0.75;
    this.blood.update();

    const entries = (Object.keys(WEAPON_COLORS) as WeaponKind[]).map((kind) => {
      const [r, g, b] = WEAPON_COLORS[kind];
      return [kind, flat(`wall-buy-${kind}`, [r, g, b], { emissive: [r, g, b], emissiveIntensity: 0.9 })] as const;
    });
    this.wallBuys = Object.fromEntries(entries) as Record<WeaponKind, pc.StandardMaterial>;

    this.all.push(
      ...this.floors,
      this.baseFloor,
      this.ceiling,
      this.barrier,
      this.pipe,
      this.lightStrip,
      this.screen,
      this.glass,
      this.liquid,
      ...this.zombieShirts,
      this.zombiePants,
      this.zombieSkin,
      this.gun,
      this.gunGrip,
      this.muzzleFlash,
      this.blood,
      ...Object.values(this.solids),
      ...Object.values(this.wallBuys),
    );
  }

  solid(kind: SolidKind): pc.StandardMaterial {
    return this.solids[kind];
  }

  /** Material del suelo de una zona. */
  floor(zoneIndex: number): pc.StandardMaterial {
    return this.floors[zoneIndex % this.floors.length] ?? this.baseFloor;
  }

  /** Camisa de un zombi, elegida por su ID para que no sean todos iguales. */
  shirt(zombieId: number): pc.StandardMaterial {
    return this.zombieShirts[Math.abs(zombieId) % this.zombieShirts.length] ?? this.zombiePants;
  }

  wallBuy(kind: WeaponKind): pc.StandardMaterial {
    return this.wallBuys[kind];
  }

  /** Metros que cubre una repetición de la textura de una superficie. */
  static tileMeters(kind: SurfaceKind): number {
    return SURFACES[kind].tileMeters;
  }

  /** Qué textura usa cada tipo de sólido, para calcular las UV de su malla. */
  static solidSurface(kind: SolidKind): SurfaceKind {
    return { wall: 'panels', bench: 'bench', shelf: 'steel', desk: 'wood' }[kind] as SurfaceKind;
  }

  destroy(): void {
    for (const material of this.all) {
      material.destroy();
    }
  }
}
