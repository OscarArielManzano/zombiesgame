/**
 * Texturas PBR generadas por código (fase 4, requisito 8.2: texturas creadas para el proyecto).
 *
 * Cada superficie produce tres mapas: color (albedo), normales y brillo (gloss). Todos son
 * repetibles sin costuras. No usan el DOM ni el motor gráfico, así que se pueden probar en Node.
 * Los pixeles van en RGBA de 8 bits, fila por fila.
 */

export type SurfaceKind =
  | 'tiles'
  | 'panels'
  | 'concrete'
  | 'ceiling'
  | 'steel'
  | 'bench'
  | 'hazard'
  | 'wood'
  | 'cloth'
  | 'flesh';

export interface SurfaceSpec {
  /** Lado de la textura, en pixeles. */
  readonly size: number;
  /** Metros del mundo que cubre una repetición de la textura. */
  readonly tileMeters: number;
  /** Cuánto relieve tienen las normales. */
  readonly normalStrength: number;
}

export const SURFACES: Readonly<Record<SurfaceKind, SurfaceSpec>> = {
  tiles: { size: 512, tileMeters: 2, normalStrength: 3 },
  panels: { size: 512, tileMeters: 2, normalStrength: 3.5 },
  concrete: { size: 256, tileMeters: 3, normalStrength: 2.5 },
  ceiling: { size: 256, tileMeters: 2, normalStrength: 2 },
  steel: { size: 256, tileMeters: 1, normalStrength: 1 },
  bench: { size: 256, tileMeters: 1.5, normalStrength: 1 },
  hazard: { size: 256, tileMeters: 1, normalStrength: 1.5 },
  wood: { size: 256, tileMeters: 1, normalStrength: 3 },
  cloth: { size: 128, tileMeters: 0.5, normalStrength: 2 },
  flesh: { size: 128, tileMeters: 0.4, normalStrength: 1.5 },
};

export interface SurfaceMaps {
  readonly size: number;
  /** Color base, RGBA. */
  readonly albedo: Uint8Array;
  /** Normales en espacio tangente, RGBA, con Y hacia arriba en la imagen. */
  readonly normal: Uint8Array;
  /** Brillo en los canales R, G y B, RGBA. */
  readonly gloss: Uint8Array;
}

/** Datos de un pixel. Se reutiliza el mismo objeto para no crear uno por pixel. */
interface Texel {
  height: number;
  r: number;
  g: number;
  b: number;
  gloss: number;
}

type Painter = (u: number, v: number, seed: number, out: Texel) => void;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

function smooth(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Hash entero a [0, 1). */
export function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Ruido de valor repetible. `u` y `v` van de 0 a 1 y la textura se repite cada 1, porque los
 * periodos son enteros: `valueNoise(u + 1, v) === valueNoise(u, v)`.
 */
export function valueNoise(u: number, v: number, periodX: number, periodY: number, seed: number): number {
  const x = u * periodX;
  const y = v * periodY;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const wrapX = (i: number): number => ((i % periodX) + periodX) % periodX;
  const wrapY = (i: number): number => ((i % periodY) + periodY) % periodY;
  const a = hash2(wrapX(x0), wrapY(y0), seed);
  const b = hash2(wrapX(x0 + 1), wrapY(y0), seed);
  const c = hash2(wrapX(x0), wrapY(y0 + 1), seed);
  const d = hash2(wrapX(x0 + 1), wrapY(y0 + 1), seed);
  return mix(mix(a, b, sx), mix(c, d, sx), sy);
}

/** Suma de octavas de ruido, de 0 a 1. `stretchY` alarga el ruido en vertical para hacer vetas. */
export function fbm(u: number, v: number, basePeriod: number, octaves: number, seed: number, stretchY = 1): number {
  let sum = 0;
  let amplitude = 0.5;
  let total = 0;
  let period = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(u, v, period, period * stretchY, seed + i * 31) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    period *= 2;
  }
  return sum / total;
}

// ---------- Superficies. Cada una escribe su altura, su color (0 a 1) y su brillo.

const tiles: Painter = (u, v, seed, t) => {
  const n = 4;
  const tx = Math.floor(u * n);
  const ty = Math.floor(v * n);
  const fx = u * n - tx;
  const fy = v * n - ty;
  const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
  const grout = 1 - smooth(0.018, 0.05, edge);
  const tone = 0.9 + 0.1 * hash2(tx, ty, seed);
  const dirt = fbm(u, v, 6, 4, seed + 1);
  const scuff = smooth(0.62, 0.8, fbm(u, v, 14, 2, seed + 7, 0.25));
  t.height = (1 - grout) * (0.75 + 0.25 * smooth(0.05, 0.14, edge)) + dirt * 0.04;
  const shade = tone * (0.72 + 0.28 * dirt) * (1 - 0.18 * scuff);
  t.r = mix(0.62 * shade, 0.26 * (0.7 + 0.3 * dirt), grout);
  t.g = mix(0.65 * shade, 0.26 * (0.7 + 0.3 * dirt), grout);
  t.b = mix(0.66 * shade, 0.27 * (0.7 + 0.3 * dirt), grout);
  t.gloss = mix(0.85 - 0.5 * (1 - dirt) - 0.2 * scuff, 0.1, grout);
};

const panels: Painter = (u, v, seed, t) => {
  const pu = (u * 2) % 1;
  const pv = (v * 2) % 1;
  const seam = Math.min(Math.min(pu, 1 - pu) / 0.012, Math.min(pv, 1 - pv) / 0.012);
  const seamAmount = 1 - smooth(0.6, 1.4, seam);
  // Remaches en las cuatro esquinas de cada panel.
  const corner = Math.min(
    Math.hypot(Math.min(pu, 1 - pu) - 0.05, Math.min(pv, 1 - pv) - 0.05),
    9,
  );
  const rivet = 1 - smooth(0.012, 0.022, corner);
  const streaks = fbm(u, v, 3, 3, seed, 8);
  const grime = smooth(0.35, 0.85, fbm(u, v, 5, 4, seed + 3));
  const base = 0.88 - 0.22 * grime - 0.08 * streaks;
  t.height = 0.65 - 0.4 * seamAmount + 0.25 * rivet + 0.05 * streaks;
  t.r = mix(0.56 * base, 0.12, seamAmount * 0.8) + 0.06 * rivet;
  t.g = mix(0.62 * base, 0.13, seamAmount * 0.8) + 0.06 * rivet;
  t.b = mix(0.6 * base, 0.13, seamAmount * 0.8) + 0.06 * rivet;
  t.gloss = mix(0.5 - 0.3 * grime, 0.15, seamAmount);
};

const concrete: Painter = (u, v, seed, t) => {
  const body = fbm(u, v, 4, 5, seed);
  const speckle = hash2(Math.floor(u * 256), Math.floor(v * 256), seed + 5);
  const crackNoise = Math.abs(fbm(u, v, 3, 4, seed + 11) - 0.5);
  const crack = (1 - smooth(0.002, 0.009, crackNoise)) * 0.8;
  const shade = 0.5 + 0.35 * body + 0.1 * (speckle - 0.5);
  t.height = body * 0.6 + (speckle - 0.5) * 0.08 - crack * 0.4;
  t.r = shade * 0.5 * (1 - 0.7 * crack);
  t.g = shade * 0.5 * (1 - 0.7 * crack);
  t.b = shade * 0.52 * (1 - 0.7 * crack);
  t.gloss = 0.18 + 0.1 * body;
};

const ceiling: Painter = (u, v, seed, t) => {
  const pu = (u * 2) % 1;
  const pv = (v * 2) % 1;
  const seam = 1 - smooth(0.006, 0.016, Math.min(pu, 1 - pu, pv, 1 - pv));
  // Perforaciones en una rejilla de 16 x 16 agujeros por baldosa.
  const cu = (pu * 16) % 1;
  const cv = (pv * 16) % 1;
  const hole = 1 - smooth(0.12, 0.2, Math.hypot(cu - 0.5, cv - 0.5));
  const stain = smooth(0.55, 0.9, fbm(u, v, 3, 3, seed + 2));
  const shade = 0.82 - 0.28 * stain;
  t.height = 0.7 - 0.5 * seam - 0.4 * hole;
  t.r = shade * (1 - 0.65 * hole) * (1 - 0.7 * seam);
  t.g = shade * 0.98 * (1 - 0.65 * hole) * (1 - 0.7 * seam);
  t.b = shade * 0.92 * (1 - 0.65 * hole) * (1 - 0.7 * seam);
  t.gloss = 0.08;
};

const steel: Painter = (u, v, seed, t) => {
  // Metal cepillado: ruido muy alargado en horizontal.
  const brush = valueNoise(u, v, 2, 128, seed);
  const fine = valueNoise(u, v, 4, 256, seed + 1);
  const wear = smooth(0.6, 0.9, fbm(u, v, 4, 3, seed + 4));
  const shade = 0.58 + 0.2 * (brush - 0.5) + 0.1 * (fine - 0.5) - 0.18 * wear;
  t.height = 0.5 + 0.3 * (brush - 0.5) + 0.2 * (fine - 0.5);
  t.r = shade * 0.92;
  t.g = shade * 0.95;
  t.b = shade;
  t.gloss = 0.7 - 0.35 * wear + 0.1 * (fine - 0.5);
};

const bench: Painter = (u, v, seed, t) => {
  const body = fbm(u, v, 6, 3, seed);
  const scratch = smooth(0.7, 0.9, valueNoise(u, v, 3, 90, seed + 3)) * 0.5;
  const stain = smooth(0.62, 0.85, fbm(u, v, 4, 3, seed + 9));
  t.height = 0.5 + 0.1 * body - scratch * 0.2;
  const shade = 0.78 + 0.22 * body - 0.3 * stain;
  t.r = 0.1 * shade + scratch * 0.2;
  t.g = 0.43 * shade + scratch * 0.2;
  t.b = 0.47 * shade + scratch * 0.2;
  t.gloss = 0.62 - 0.35 * stain - 0.2 * scratch;
};

const hazard: Painter = (u, v, seed, t) => {
  const stripe = (u * 8 + v * 8) % 1;
  const bar = stripe < 0.5 ? 1 : 0;
  const wear = smooth(0.5, 0.85, fbm(u, v, 5, 4, seed));
  const chip = smooth(0.78, 0.9, fbm(u, v, 12, 2, seed + 6));
  const shade = 1 - 0.55 * wear;
  t.height = 0.55 + 0.1 * bar - 0.2 * chip;
  t.r = mix(0.06, 0.95, bar) * shade + 0.2 * chip;
  t.g = mix(0.06, 0.74, bar) * shade + 0.2 * chip;
  t.b = mix(0.06, 0.08, bar) * shade + 0.2 * chip;
  t.gloss = 0.38 - 0.25 * wear;
};

const wood: Painter = (u, v, seed, t) => {
  const lines = valueNoise(u, v, 2, 96, seed);
  const grain = valueNoise(u, v, 3, 48, seed + 1);
  const rings = Math.sin((u * 6 + fbm(u, v, 3, 3, seed + 2, 2) * 3) * Math.PI * 2) * 0.5 + 0.5;
  const dirt = fbm(u, v, 5, 3, seed + 8);
  const shade = 0.55 + 0.25 * grain + 0.12 * rings - 0.2 * dirt + 0.12 * (lines - 0.5);
  t.height = 0.5 + 0.45 * lines + 0.2 * grain + 0.15 * rings;
  t.r = 0.62 * shade;
  t.g = 0.44 * shade;
  t.b = 0.28 * shade;
  t.gloss = 0.35 - 0.2 * dirt;
};

const cloth: Painter = (u, v, seed, t) => {
  // 24 hilos por repetición: unos 5 pixeles por hilo en una textura de 128.
  const warp = Math.sin(u * 24 * Math.PI * 2) * 0.5 + 0.5;
  const weft = Math.sin(v * 24 * Math.PI * 2) * 0.5 + 0.5;
  const weave = warp * weft;
  const dirt = fbm(u, v, 4, 4, seed);
  const stain = smooth(0.58, 0.78, fbm(u, v, 3, 3, seed + 5));
  const shade = 0.72 + 0.18 * weave - 0.35 * dirt;
  t.height = 0.5 + 0.35 * weave;
  // Gris claro: el color real de la ropa lo da el tinte del material.
  t.r = shade * (1 - 0.15 * stain) - 0.1 * stain;
  t.g = shade * (1 - 0.65 * stain);
  t.b = shade * (1 - 0.65 * stain);
  t.gloss = 0.12;
};

const flesh: Painter = (u, v, seed, t) => {
  const mottle = fbm(u, v, 5, 4, seed);
  const bruise = smooth(0.55, 0.8, fbm(u, v, 3, 3, seed + 4));
  const vein = 1 - smooth(0.01, 0.04, Math.abs(fbm(u, v, 6, 3, seed + 9) - 0.5));
  t.height = 0.5 + 0.2 * mottle - 0.1 * vein;
  const shade = 0.7 + 0.3 * mottle;
  t.r = shade * mix(0.68, 0.42, bruise) - 0.1 * vein;
  t.g = shade * mix(0.74, 0.4, bruise) - 0.05 * vein;
  t.b = shade * mix(0.6, 0.45, bruise);
  t.gloss = 0.3 + 0.2 * vein;
};

const PAINTERS: Readonly<Record<SurfaceKind, Painter>> = {
  tiles,
  panels,
  concrete,
  ceiling,
  steel,
  bench,
  hazard,
  wood,
  cloth,
  flesh,
};

/** Y de las normales: 1 si la fila 0 de la imagen es el borde superior de la textura, -1 si no. */
const NORMAL_Y_SIGN = 1;

/** Normales en espacio tangente a partir de la altura. La imagen se trata como repetible. */
function heightToNormals(height: Float32Array, size: number, strength: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const at = (x: number, y: number): number => height[((y + size) % size) * size + ((x + size) % size)] ?? 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength * NORMAL_Y_SIGN;
      const length = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out[i] = Math.round((-dx / length * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round((-dy / length * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round((1 / length * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Genera los mapas de una superficie. Con la misma semilla el resultado es idéntico. */
export function generateSurface(kind: SurfaceKind, seed = 1): SurfaceMaps {
  const { size, normalStrength } = SURFACES[kind];
  const paint = PAINTERS[kind];
  const albedo = new Uint8Array(size * size * 4);
  const gloss = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const texel: Texel = { height: 0, r: 0, g: 0, b: 0, gloss: 0 };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      paint((x + 0.5) / size, (y + 0.5) / size, seed, texel);
      const index = y * size + x;
      const i = index * 4;
      height[index] = texel.height;
      albedo[i] = Math.round(clamp01(texel.r) * 255);
      albedo[i + 1] = Math.round(clamp01(texel.g) * 255);
      albedo[i + 2] = Math.round(clamp01(texel.b) * 255);
      albedo[i + 3] = 255;
      const g = Math.round(clamp01(texel.gloss) * 255);
      gloss[i] = g;
      gloss[i + 1] = g;
      gloss[i + 2] = g;
      gloss[i + 3] = 255;
    }
  }
  return { size, albedo, normal: heightToNormals(height, size, normalStrength), gloss };
}

/**
 * Salpicadura de sangre para el suelo, RGBA con transparencia. Un núcleo con gotas alrededor y
 * algún chorro. El centro de la imagen es el punto de impacto.
 */
export function generateDecal(size: number, seed = 1): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const dx = u - 0.5;
      const dy = v - 0.5;
      const radius = Math.hypot(dx, dy) * 2;
      const angle = Math.atan2(dy, dx);
      const body = fbm(u, v, 8, 4, seed);
      // El borde se rompe con ruido y con gajos que se alargan en algunas direcciones.
      const spikes = 0.55 + 0.45 * Math.abs(Math.sin(angle * 3.5 + body * 6));
      const core = 1 - smooth(0.12, 0.38 + 0.25 * body, radius / spikes);
      const drops = smooth(0.7, 0.8, valueNoise(u, v, 24, 24, seed + 3)) * (1 - smooth(0.4, 0.95, radius));
      const alpha = clamp01(core + drops);
      const dark = 0.35 + 0.65 * body;
      const i = (y * size + x) * 4;
      out[i] = Math.round((0.32 * dark + 0.06) * 255);
      out[i + 1] = Math.round(0.02 * dark * 255);
      out[i + 2] = Math.round(0.02 * dark * 255);
      out[i + 3] = Math.round(alpha * 0.92 * 255);
    }
  }
  return out;
}
