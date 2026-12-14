import * as pc from 'playcanvas';
import { generateDecal, generateSurface, SURFACES, type SurfaceKind } from './procedural-textures';

export interface SurfaceTextureSet {
  readonly albedo: pc.Texture;
  readonly normal: pc.Texture;
  readonly gloss: pc.Texture;
}

/** Nivel de filtrado anisótropo. Evita que el suelo se vea borroso a ras de pantalla. */
const ANISOTROPY = 8;
/** Lado, en pixeles, de la textura de salpicadura de sangre. */
const DECAL_SIZE = 256;

function createTexture(
  device: pc.GraphicsDevice,
  name: string,
  size: number,
  pixels: Uint8Array,
  srgb: boolean,
  repeat = true,
): pc.Texture {
  return new pc.Texture(device, {
    name,
    width: size,
    height: size,
    // Solo el color va en sRGB. Las normales y el brillo son datos, no colores.
    format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    anisotropy: ANISOTROPY,
    levels: [pixels],
  });
}

/**
 * Texturas PBR del laboratorio, generadas por código (ver `procedural-textures.ts`). Se crean una
 * vez por dispositivo gráfico y se reutilizan en todas las partidas: generarlas tarda cerca de un
 * segundo y no debe repetirse al jugar de nuevo.
 */
export class SurfaceTextures {
  private readonly device: pc.GraphicsDevice;
  private readonly sets = new Map<SurfaceKind, SurfaceTextureSet>();
  private bloodDecal: pc.Texture | null = null;

  constructor(device: pc.GraphicsDevice) {
    this.device = device;
  }

  get(kind: SurfaceKind): SurfaceTextureSet {
    const existing = this.sets.get(kind);
    if (existing) {
      return existing;
    }
    const { size } = SURFACES[kind];
    const maps = generateSurface(kind);
    const created: SurfaceTextureSet = {
      albedo: createTexture(this.device, `${kind}-albedo`, size, maps.albedo, true),
      normal: createTexture(this.device, `${kind}-normal`, size, maps.normal, false),
      gloss: createTexture(this.device, `${kind}-gloss`, size, maps.gloss, false),
    };
    this.sets.set(kind, created);
    return created;
  }

  /** Salpicadura de sangre con transparencia, sin repetición. */
  blood(): pc.Texture {
    this.bloodDecal ??= createTexture(this.device, 'blood', DECAL_SIZE, generateDecal(DECAL_SIZE, 5), true, false);
    return this.bloodDecal;
  }

  /** Genera todas las texturas ahora, para que no haya tirones al empezar una partida. */
  preload(): void {
    for (const kind of Object.keys(SURFACES) as SurfaceKind[]) {
      this.get(kind);
    }
    this.blood();
  }
}

const cache = new WeakMap<pc.GraphicsDevice, SurfaceTextures>();

/** Texturas compartidas del dispositivo gráfico. */
export function surfaceTextures(device: pc.GraphicsDevice): SurfaceTextures {
  let textures = cache.get(device);
  if (!textures) {
    textures = new SurfaceTextures(device);
    cache.set(device, textures);
  }
  return textures;
}
