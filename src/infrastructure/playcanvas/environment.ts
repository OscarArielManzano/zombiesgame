import * as pc from 'playcanvas';
import { hash2, valueNoise } from './procedural-textures';

const WIDTH = 256;
const HEIGHT = 128;

/**
 * Imagen de 360 grados de un laboratorio: suelo y techo oscuros, tubos fluorescentes en lo alto y
 * paneles de luz fría. Es lo que reflejan las superficies brillantes. Sin ella el metal solo
 * refleja negro y todo se ve plano. Proyección equirectangular, RGBA de 8 bits.
 */
export function paintEnvironment(): Uint8Array {
  const out = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const u = (x + 0.5) / WIDTH;
      const v = (y + 0.5) / HEIGHT;
      // v = 0 es el cenit y v = 1 el nadir.
      const elevation = 1 - v * 2;
      let r: number;
      let g: number;
      let b: number;
      if (elevation > 0) {
        // Techo: gris azulado que se aclara hacia arriba.
        const ceiling = 0.16 + 0.2 * elevation;
        r = ceiling * 0.9;
        g = ceiling * 0.95;
        b = ceiling * 1.1;
        // Tubos fluorescentes: franjas largas en el techo, repetidas en acimut.
        const tube = Math.max(0, 1 - Math.abs(((u * 6) % 1) - 0.5) * 14) * Math.max(0, 1 - Math.abs(elevation - 0.62) * 9);
        r += tube * 0.95;
        g += tube * 1;
        b += tube * 0.92;
      } else {
        // Suelo: más oscuro, con un brillo leve de baldosa.
        const floor = 0.1 + 0.05 * (1 + elevation);
        r = floor;
        g = floor * 1.05;
        b = floor * 1.1;
      }
      // Paneles de luz fría a la altura de los ojos.
      const panel = Math.max(0, 1 - Math.abs(((u * 3 + 0.2) % 1) - 0.5) * 7) * Math.max(0, 1 - Math.abs(elevation - 0.05) * 7);
      r += panel * 0.3;
      g += panel * 0.45;
      b += panel * 0.55;
      const grain = (valueNoise(u, v, 16, 8, 3) - 0.5) * 0.03 + (hash2(x, y, 4) - 0.5) * 0.01;
      const i = (y * WIDTH + x) * 4;
      out[i] = Math.round(Math.min(1, Math.max(0, r + grain)) * 255);
      out[i + 1] = Math.round(Math.min(1, Math.max(0, g + grain)) * 255);
      out[i + 2] = Math.round(Math.min(1, Math.max(0, b + grain)) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

const cache = new WeakMap<pc.GraphicsDevice, pc.Texture>();

/**
 * Atlas de iluminación del entorno para los reflejos y la luz ambiente de los materiales. Se
 * construye una sola vez por dispositivo gráfico y se comparte entre partidas.
 */
export function sharedEnvironment(device: pc.GraphicsDevice): pc.Texture {
  let atlas = cache.get(device);
  if (!atlas) {
    atlas = createEnvironmentAtlas(device);
    cache.set(device, atlas);
  }
  return atlas;
}

function createEnvironmentAtlas(device: pc.GraphicsDevice): pc.Texture {
  const source = new pc.Texture(device, {
    name: 'environment-source',
    width: WIDTH,
    height: HEIGHT,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: false,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    projection: pc.TEXTUREPROJECTION_EQUIRECT,
    levels: [paintEnvironment()],
  });
  const lighting = pc.EnvLighting.generateLightingSource(source);
  const atlas = pc.EnvLighting.generateAtlas(lighting);
  lighting.destroy();
  source.destroy();
  return atlas;
}
