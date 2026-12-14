import * as pc from 'playcanvas';
import { addQuad, createQuadMesh } from './box-mesh';
import type { LabMaterials } from './materials';

/** Manchas que se conservan a la vez. Al llegar al tope se reutiliza la más antigua. */
const MAX_DECALS = 28;
/** Tamaño de una mancha, en metros. */
const MIN_SIZE = 0.9;
const MAX_SIZE = 1.7;
/** Altura sobre el suelo. Cada mancha sube un poco más para que no parpadeen entre ellas. */
const BASE_HEIGHT = 0.012;
const STEP_HEIGHT = 0.0006;

/**
 * Salpicaduras de sangre en el suelo, donde muere cada zombi. Es un pool: las entidades se crean
 * al empezar y se reutilizan en círculo, la más antigua primero. Solo adorno, no afecta a la partida.
 */
export class BloodDecals {
  private readonly entities: pc.Entity[] = [];
  private readonly mesh: pc.Mesh;
  private next = 0;

  constructor(parent: pc.Entity, device: pc.GraphicsDevice, materials: LabMaterials) {
    // Un cuadrado horizontal de 1 m. La normal es right x up = (1,0,0) x (0,0,-1) = (0,1,0), hacia arriba.
    this.mesh = createQuadMesh(device, [1, 0, 0], [0, 0, -1], 1, 1);
    for (let i = 0; i < MAX_DECALS; i++) {
      const entity = addQuad(parent, `blood-${String(i)}`, this.mesh, materials.blood, { x: 0, y: BASE_HEIGHT + i * STEP_HEIGHT, z: 0 });
      entity.enabled = false;
      this.entities.push(entity);
    }
  }

  /** Manchas visibles ahora mismo. */
  get visible(): number {
    return this.entities.filter((e) => e.enabled).length;
  }

  /** Pone una mancha en (x, z) con giro y tamaño al azar. `random` devuelve valores en [0, 1). */
  splatter(x: number, z: number, random: () => number = Math.random): void {
    const entity = this.entities[this.next];
    if (!entity) {
      return;
    }
    this.next = (this.next + 1) % this.entities.length;
    const size = MIN_SIZE + (MAX_SIZE - MIN_SIZE) * random();
    entity.setLocalPosition(x, entity.getLocalPosition().y, z);
    entity.setLocalEulerAngles(0, random() * 360, 0);
    entity.setLocalScale(size, 1, size);
    entity.enabled = true;
  }

  /** Quita todas las manchas. */
  clear(): void {
    for (const entity of this.entities) {
      entity.enabled = false;
    }
    this.next = 0;
  }

  dispose(): void {
    this.mesh.destroy();
  }
}
