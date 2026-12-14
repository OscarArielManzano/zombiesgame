import * as pc from 'playcanvas';

/** Resolución del mapa de sombras, en pixeles. */
const SHADOW_RESOLUTION = 1024;

/**
 * Linterna del jugador: una luz focal pegada a la cámara que proyecta sombras. Es la única luz
 * dinámica con sombra del juego (requisito 8.3): el resto de la iluminación es luz sin sombras de
 * los tubos fluorescentes. Las sombras de los zombis y los muebles sobre las paredes dan el
 * aspecto de cámara corporal con linterna.
 */
export class Flashlight {
  private readonly entity: pc.Entity;

  constructor(camera: pc.Entity) {
    this.entity = new pc.Entity('flashlight');
    this.entity.addComponent('light', {
      type: 'spot',
      color: new pc.Color(1, 0.95, 0.85),
      intensity: 2.6,
      range: 26,
      innerConeAngle: 14,
      outerConeAngle: 38,
      castShadows: true,
      shadowResolution: SHADOW_RESOLUTION,
      shadowBias: 0.25,
      normalOffsetBias: 0.04,
    });
    // Un poco a la derecha y abajo, como una linterna sujeta al hombro. Las luces focales alumbran
    // hacia -Y local, así que se giran 90 grados para que miren hacia delante (-Z).
    this.entity.setLocalPosition(0.18, -0.12, -0.1);
    this.entity.setLocalEulerAngles(90, 0, 0);
    camera.addChild(this.entity);
  }

  get enabled(): boolean {
    return this.entity.enabled;
  }

  toggle(): void {
    this.entity.enabled = !this.entity.enabled;
  }

  dispose(): void {
    this.entity.destroy();
  }
}
