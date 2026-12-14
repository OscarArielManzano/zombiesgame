import * as pc from 'playcanvas';

export interface LabelOptions {
  readonly title: string;
  readonly subtitle?: string;
  /** Color del texto y del marco, en CSS. */
  readonly color: string;
  readonly width: number;
  readonly height: number;
}

/**
 * Textura con un letrero dibujado por código: panel oscuro, marco, título y subtítulo. Se usa como
 * mapa de color y de emisión, para que el letrero se lea con poca luz. Requiere el DOM.
 */
export function createLabelTexture(device: pc.GraphicsDevice, options: LabelOptions): pc.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('No se pudo crear el contexto 2D para un letrero');
  }
  const { width, height, color } = options;

  context.fillStyle = '#0b0e10';
  context.fillRect(0, 0, width, height);
  // Marco y esquinas marcadas.
  context.strokeStyle = color;
  context.lineWidth = Math.max(3, height * 0.04);
  context.strokeRect(context.lineWidth, context.lineWidth, width - 2 * context.lineWidth, height - 2 * context.lineWidth);
  context.fillStyle = color;
  const tab = height * 0.16;
  context.fillRect(0, 0, tab, tab * 0.35);
  context.fillRect(width - tab, height - tab * 0.35, tab, tab * 0.35);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const titleSize = fitFont(context, options.title, width * 0.86, height * (options.subtitle ? 0.42 : 0.5));
  context.font = `700 ${String(titleSize)}px "Segoe UI", Arial, sans-serif`;
  context.fillStyle = color;
  context.fillText(options.title, width / 2, height * (options.subtitle ? 0.4 : 0.5));
  if (options.subtitle) {
    const subSize = fitFont(context, options.subtitle, width * 0.8, height * 0.2);
    context.font = `500 ${String(subSize)}px "Segoe UI", Arial, sans-serif`;
    context.fillStyle = '#d9dde0';
    context.fillText(options.subtitle, width / 2, height * 0.74);
  }

  return new pc.Texture(device, {
    name: `label-${options.title}`,
    width,
    height,
    format: pc.PIXELFORMAT_SRGBA8,
    mipmaps: true,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    anisotropy: 8,
    levels: [canvas],
  });
}

/** Mayor tamaño de letra, hasta `maxHeight`, con el que el texto cabe en `maxWidth`. */
function fitFont(context: CanvasRenderingContext2D, text: string, maxWidth: number, maxHeight: number): number {
  let size = Math.floor(maxHeight);
  for (; size > 8; size -= 2) {
    context.font = `700 ${String(size)}px "Segoe UI", Arial, sans-serif`;
    if (context.measureText(text).width <= maxWidth) {
      break;
    }
  }
  return size;
}
