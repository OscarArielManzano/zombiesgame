import * as pc from 'playcanvas';
import type { ZombieSnapshot } from '../../application/snapshot';
import { BALANCE } from '../../domain/config/balance';
import type { EntityId } from '../../domain/world/types';
import { addBox } from './entity-utils';
import type { LabMaterials } from './materials';
import { walkFromSpeed, zombiePose } from './zombie-animation';

/** Todas las piezas del zombi proyectan y reciben sombra de la linterna. */
const SHADOWS = { castShadows: true, receiveShadows: true } as const;
/** Constante de tiempo, en segundos, con la que se suaviza la velocidad medida. */
const SPEED_SMOOTHING = 0.15;
/** Por encima de esta distancia entre dos frames se asume un salto, no una carrera. */
const TELEPORT_DISTANCE = 3;

interface Slot {
  readonly entity: pc.Entity;
  readonly shirtParts: readonly pc.RenderComponent[];
  readonly torso: pc.Entity;
  readonly head: pc.Entity;
  readonly legLeft: pc.Entity;
  readonly legRight: pc.Entity;
  readonly armLeft: pc.Entity;
  readonly armRight: pc.Entity;
  lastSeenFrame: number;
  lastX: number;
  lastZ: number;
  hasLast: boolean;
  speed: number;
  phase: number;
}

function pivot(parent: pc.Entity, name: string, x: number, y: number): pc.Entity {
  const node = new pc.Entity(name);
  node.setLocalPosition(x, y, 0);
  parent.addChild(node);
  return node;
}

/**
 * Pool de entidades de zombi (tarea 2.4). Se crean todas al arrancar y durante la partida solo se
 * activan, se mueven y se desactivan: no se crean ni destruyen entidades por oleada (design.md,
 * sección 6). Si un snapshot trae más zombis que el pool, el pool crece, pero con el balance
 * normal no ocurre porque su tamaño es el máximo de zombis vivos.
 *
 * El modelo es un humanoide de cajas con caminata procedural (ver `zombie-animation.ts`). Sus
 * medidas respetan los hitboxes: lo que se ve es lo que se golpea. El zombi con esqueleto hecho en
 * un programa de modelado queda para cuando se puedan importar modelos glTF.
 */
export class ZombiePool {
  private readonly parent: pc.Entity;
  private readonly materials: LabMaterials;
  private readonly free: Slot[] = [];
  private readonly active = new Map<EntityId, Slot>();
  private frame = 0;
  private time = 0;

  constructor(parent: pc.Entity, materials: LabMaterials, size: number) {
    this.parent = parent;
    this.materials = materials;
    for (let i = 0; i < size; i++) {
      this.free.push(this.createSlot(i));
    }
  }

  /** Número de zombis que se están dibujando. */
  get activeCount(): number {
    return this.active.size;
  }

  /** Número de entidades creadas, activas o libres. */
  get capacity(): number {
    return this.active.size + this.free.length;
  }

  /** Última posición dibujada de un zombi, por ejemplo para salpicar sangre donde muere. */
  positionOf(id: EntityId): { readonly x: number; readonly z: number } | null {
    const slot = this.active.get(id);
    if (!slot) {
      return null;
    }
    const position = slot.entity.getLocalPosition();
    return { x: position.x, z: position.z };
  }

  /** Muestra exactamente los zombis del snapshot. `dt` en segundos. */
  sync(zombies: readonly ZombieSnapshot[], dt: number): void {
    this.frame += 1;
    this.time += dt;
    for (const zombie of zombies) {
      let slot = this.active.get(zombie.id);
      if (!slot) {
        slot = this.free.pop() ?? this.createSlot(this.capacity);
        this.activate(slot, zombie.id);
      }
      slot.lastSeenFrame = this.frame;
      this.measureSpeed(slot, zombie, dt);
      this.pose(slot, zombie);
    }
    for (const [id, slot] of this.active) {
      if (slot.lastSeenFrame !== this.frame) {
        slot.entity.enabled = false;
        slot.hasLast = false;
        this.active.delete(id);
        this.free.push(slot);
      }
    }
  }

  private activate(slot: Slot, id: EntityId): void {
    slot.entity.enabled = true;
    slot.hasLast = false;
    slot.speed = 0;
    slot.phase = (Math.abs(id) * 2.399963) % (Math.PI * 2);
    // Cada zombi lleva una camisa de un tono distinto, según su ID.
    const shirt = this.materials.shirt(id);
    for (const part of slot.shirtParts) {
      part.material = shirt;
    }
    this.active.set(id, slot);
  }

  private measureSpeed(slot: Slot, zombie: ZombieSnapshot, dt: number): void {
    const { x, z } = zombie.position;
    if (slot.hasLast && dt > 0) {
      const distance = Math.hypot(x - slot.lastX, z - slot.lastZ);
      const instant = distance > TELEPORT_DISTANCE ? 0 : distance / dt;
      slot.speed += (instant - slot.speed) * (1 - Math.exp(-dt / SPEED_SMOOTHING));
    }
    slot.lastX = x;
    slot.lastZ = z;
    slot.hasLast = true;
  }

  private pose(slot: Slot, zombie: ZombieSnapshot): void {
    slot.entity.setLocalPosition(zombie.position.x, zombie.position.y, zombie.position.z);
    slot.entity.setLocalEulerAngles(0, zombie.yaw * pc.math.RAD_TO_DEG, 0);

    const pose = zombiePose(this.time, slot.phase, walkFromSpeed(slot.speed));
    slot.legLeft.setLocalEulerAngles(pose.legLeft, 0, 0);
    slot.legRight.setLocalEulerAngles(pose.legRight, 0, 0);
    slot.armLeft.setLocalEulerAngles(pose.armLeft, 0, 0);
    slot.armRight.setLocalEulerAngles(pose.armRight, 0, 0);
    slot.torso.setLocalEulerAngles(pose.lean, 0, 0);
    slot.torso.setLocalPosition(0, pose.bob, 0);
    slot.head.setLocalEulerAngles(-pose.lean * 0.6, pose.headTurn, 0);
  }

  private createSlot(index: number): Slot {
    const { headBottom, headHalfWidth, body } = BALANCE.zombie;
    const m = this.materials;
    const root = new pc.Entity(`zombie-${String(index)}`);
    const headSize = headHalfWidth * 2;
    const hip = 0.78;
    const shoulder = headBottom - 0.12;

    // Piernas: el pivote está en la cadera y la caja cuelga de él.
    const legLeft = pivot(root, 'leg-left', -0.12, hip);
    const legRight = pivot(root, 'leg-right', 0.12, hip);
    addBox(legLeft, 'leg', m.zombiePants, { x: 0, y: -0.39, z: 0 }, { x: 0.2, y: 0.78, z: 0.22 }, SHADOWS);
    addBox(legRight, 'leg', m.zombiePants, { x: 0, y: -0.39, z: 0 }, { x: 0.2, y: 0.78, z: 0.22 }, SHADOWS);

    // Torso y cabeza cuelgan de un nodo que se inclina desde la cadera.
    const torso = pivot(root, 'torso', 0, 0);
    const chest = addBox(
      torso,
      'chest',
      m.shirt(0),
      { x: 0, y: (hip + shoulder + 0.06) / 2, z: 0 },
      { x: body.halfWidth * 2 - 0.1, y: shoulder + 0.06 - hip, z: 0.28 },
      SHADOWS,
    );
    const head = pivot(torso, 'head', 0, headBottom);
    addBox(head, 'skull', m.zombieSkin, { x: 0, y: headSize / 2, z: 0 }, { x: headSize, y: headSize, z: headSize }, SHADOWS);

    // Brazos estirados hacia delante. Manga de camisa arriba y piel en el antebrazo.
    const armLeft = pivot(torso, 'arm-left', -0.33, shoulder);
    const armRight = pivot(torso, 'arm-right', 0.33, shoulder);
    const sleeves: pc.Entity[] = [];
    for (const arm of [armLeft, armRight]) {
      sleeves.push(addBox(arm, 'sleeve', m.shirt(0), { x: 0, y: -0.14, z: 0 }, { x: 0.15, y: 0.28, z: 0.15 }, SHADOWS));
      addBox(arm, 'forearm', m.zombieSkin, { x: 0, y: -0.43, z: 0 }, { x: 0.12, y: 0.3, z: 0.12 }, SHADOWS);
    }

    root.enabled = false;
    this.parent.addChild(root);
    const shirtParts = [chest, ...sleeves].flatMap((e) => (e.render ? [e.render] : []));
    return {
      entity: root,
      shirtParts,
      torso,
      head,
      legLeft,
      legRight,
      armLeft,
      armRight,
      lastSeenFrame: 0,
      lastX: 0,
      lastZ: 0,
      hasLast: false,
      speed: 0,
      phase: 0,
    };
  }
}
