import * as pc from 'playcanvas';
import { POST_PROCESS_SETTINGS } from './post-process-config';
import { PostProcessPass } from './post-process-pass';

/** Resolución interna de render (requisito 9.1). */
export const RENDER_WIDTH = 1280;
export const RENDER_HEIGHT = 720;
/** Tamaño en el que se muestra el canvas (requisito 9.1). */
export const DISPLAY_WIDTH = 1920;
export const DISPLAY_HEIGHT = 1080;

export interface GameApp {
  readonly app: pc.Application;
  /** Entidad de la cámara. El renderer la mueve con los ojos del jugador. */
  readonly camera: pc.Entity;
  /** Backend gráfico activo: 'webgpu' o 'webgl2'. */
  readonly deviceType: string;
}

export interface GameAppOptions {
  /** Se llama al terminar cada frame, después del post-proceso. */
  readonly onFrameEnd: () => void;
}

/**
 * Crea la aplicación PlayCanvas con una escena vacía. La cámara renderiza a una textura de
 * 1280x720 y un pase de pantalla completa aplica el post-proceso sobre el canvas.
 *
 * El canvas mantiene su resolución interna fija (requisito 9.1) y se muestra a 1920x1080 si la
 * ventana lo permite. En ventanas más pequeñas se reduce conservando la proporción 16:9, en lugar
 * de recortar los bordes. No arranca el bucle: quien llama registra sus manejadores y llama a `app.start()`.
 */
export async function createGameApp(canvas: HTMLCanvasElement, options: GameAppOptions): Promise<GameApp> {
  const device = await pc.createGraphicsDevice(canvas, {
    deviceTypes: [pc.DEVICETYPE_WEBGPU, pc.DEVICETYPE_WEBGL2],
    antialias: false,
  });

  const app = new pc.Application(canvas, { graphicsDevice: device });
  app.setCanvasResolution(pc.RESOLUTION_FIXED, RENDER_WIDTH, RENDER_HEIGHT);
  app.setCanvasFillMode(pc.FILLMODE_KEEP_ASPECT);
  // KEEP_ASPECT escala a la ventana sin pasar de lo que cabe. Con 1920x1080 disponibles, el canvas
  // se muestra exactamente a ese tamaño. PlayCanvas no escucha 'resize' por su cuenta.
  window.addEventListener('resize', () => {
    app.resizeCanvas();
  });

  const sceneColor = new pc.Texture(device, {
    name: 'scene-color',
    width: RENDER_WIDTH,
    height: RENDER_HEIGHT,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: false,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
  });
  const sceneTarget = new pc.RenderTarget({ colorBuffer: sceneColor, depth: true });

  const cameraEntity = new pc.Entity('camera');
  const camera = cameraEntity.addComponent('camera', {
    clearColor: new pc.Color(0.02, 0.02, 0.025, 1),
    fov: 62,
    nearClip: 0.1,
    farClip: 200,
  });
  if (!camera) {
    throw new Error('No se pudo crear el componente de cámara');
  }
  camera.renderTarget = sceneTarget;
  // Mapeo de tonos de cine: las luces fuertes no se queman a blanco y las sombras conservan detalle.
  camera.toneMapping = pc.TONEMAP_ACES;
  app.root.addChild(cameraEntity);

  const postProcess = new PostProcessPass(device, sceneColor, POST_PROCESS_SETTINGS);

  let elapsedSeconds = 0;
  app.on('update', (dt: number) => {
    elapsedSeconds += dt;
  });
  // El post-proceso dibuja en el back buffer. Debe ejecutarse durante el frame, después de que la
  // cámara renderice a la textura. En 'frameend' el back buffer ya está presentado y destruido.
  app.scene.on('postrender', () => {
    postProcess.setTime(elapsedSeconds);
    postProcess.render();
  });
  app.on('frameend', () => {
    options.onFrameEnd();
  });

  return { app, camera: cameraEntity, deviceType: device.deviceType };
}
