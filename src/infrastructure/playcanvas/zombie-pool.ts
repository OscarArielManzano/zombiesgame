import * as pc from 'playcanvas';
import type { ZombieSnapshot } from '../../application/snapshot';
import { BALANCE } from '../../domain/config/balance';
import type { EntityId } from '../../domain/world/types';
import { addBox } from './entity-utils';
import type { LabMaterials } from './materials';

interface Slot {
  readonly entity: pc.Entity;
  lastSeenFrame: number;
}

/**
 * Pool de entidades de zombie (tarea 2.4). Se crean todas al arrancar y durante la partida solo se
 * activan, se mueven y se desactivan: no se crean ni destruyen entidades por oleada (design.md,
 * sección 6). Si un snapshot trae más zombies que el pool, el pool crece, pero con el balance
 * normal no ocurre porque su tamaño es el máximo de zombies vivos.
 *
 * El modelo es provisional (cajas del tamaño de los hitboxes). El zombie animado llega en la fase 4.
 */
export class ZombiePool {
  private readonly parent: pc.Entity;
  private readonly materials: LabMaterials;
  private readonly free: Slot[] = [];
  private readonly active = new Map<EntityId, Slot>();
  private frame = 0;

  constructor(parent: pc.Entity, materials: LabMaterials, size: number) {
    this.parent = parent;
    this.materials = materials;
    for (let i = 0; i < size; i++) {
      this.free.push(this.createSlot(i));
    }
  }

  /** Número de zombies que se están dibujando. */
  get activeCount(): number {
    return this.active.size;
  }

  /** Número de entidades creadas, activas o libres. */
  get capacity(): number {
    return this.active.size + this.free.length;
  }

  /** Muestra exactamente los zombies del snapshot. */
  sync(zombies: readonly ZombieSnapshot[]): void {
    this.frame += 1;
    for (const zombie of zombies) {
      let slot = this.active.get(zombie.id);
      if (!slot) {
        slot = this.free.pop() ?? this.createSlot(this.capacity);
        slot.entity.enabled = true;
        this.active.set(zombie.id, slot);
      }
      slot.lastSeenFrame = this.frame;
      slot.entity.setLocalPosition(zombie.position.x, zombie.position.y, zombie.position.z);
      slot.entity.setLocalEulerAngles(0, zombie.yaw * pc.math.RAD_TO_DEG, 0);
    }
    for (const [id, slot] of this.active) {
      if (slot.lastSeenFrame !== this.frame) {
        slot.entity.enabled = false;
        this.active.delete(id);
        this.free.push(slot);
      }
    }
  }

  private createSlot(index: number): Slot {
    const { body, headBottom, headHalfWidth } = BALANCE.zombie;
    const root = new pc.Entity(`zombie-${String(index)}`);
    const headSize = headHalfWidth * 2;
    // Cuerpo y cabeza con las medidas de los hitboxes, para que lo que se ve sea lo que se golpea.
    addBox(root, 'body', this.materials.zombieBody, { x: 0, y: headBottom / 2, z: 0 }, { x: body.halfWidth * 2, y: headBottom, z: body.halfWidth * 2 });
    addBox(root, 'head', this.materials.zombieHead, { x: 0, y: headBottom + headSize / 2, z: 0 }, { x: headSize, y: headSize, z: headSize });
    // Brazos extendidos hacia delante (-Z local) para distinguir hacia dónde mira.
    addBox(root, 'arms', this.materials.zombieArm, { x: 0, y: headBottom - 0.25, z: -body.halfWidth - 0.25 }, { x: body.halfWidth * 2 - 0.1, y: 0.14, z: 0.55 });
    root.enabled = false;
    this.parent.addChild(root);
    return { entity: root, lastSeenFrame: 0 };
  }
}
