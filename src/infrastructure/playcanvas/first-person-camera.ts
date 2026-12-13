import * as pc from 'playcanvas';
import type { PlayerSnapshot } from '../../application/snapshot';
import { BALANCE } from '../../domain/config/balance';
import { addBox } from './entity-utils';

/** Radianes de ciclo de balanceo por metro recorrido. Un ciclo completo son dos pasos. */
const BOB_RADIANS_PER_METER = 3.9;
/** Constante de tiempo, en segundos, con la que se suaviza la velocidad medida. */
const SPEED_SMOOTHING = 0.08;
/** Por encima de esta distancia entre dos frames se asume un salto de posición, no una carrera. */
const TELEPORT_DISTANCE = 3;
/** Factor máximo de balanceo. Correr (7 m/s) da 1,55 con el balance inicial. */
const MAX_BOB_FACTOR = 1.7;

/** Amplitudes del balanceo caminando, en metros y grados. */
const CAMERA_BOB_Y = 0.03;
const CAMERA_SWAY_X = 0.015;
const CAMERA_ROLL_DEGREES = 0.4;
const WEAPON_BOB_X = 0.014;
const WEAPON_BOB_Y = 0.016;
const WEAPON_ROLL_DEGREES = 2.5;
const BREATH_AMPLITUDE = 0.002;
const BREATH_FREQUENCY = 1.6;

/** Posición del arma respecto a la cámara, en reposo. */
const WEAPON_REST = { x: 0.22, y: -0.2, z: -0.45 };

/**
 * Cámara en primera persona (tarea 2.5, requisitos 2.1 y 2.2).
 *
 * Coloca la cámara a la altura de los ojos del jugador y la orienta con su yaw y pitch. Al moverse
 * añade una sacudida de cámara (subida, vaivén lateral y balanceo) y mueve el arma con su propio
 * balanceo. Todo escala con la velocidad medida entre frames, así que parado solo queda un leve
 * movimiento de respiración.
 */
export class FirstPersonCamera {
  private readonly camera: pc.Entity;
  private readonly weapon: pc.Entity;
  private phase = 0;
  private speed = 0;
  private time = 0;
  private lastX: number | null = null;
  private lastZ: number | null = null;

  constructor(camera: pc.Entity, gunMaterial: pc.Material) {
    this.camera = camera;
    this.weapon = new pc.Entity('viewmodel');
    this.weapon.setLocalPosition(WEAPON_REST.x, WEAPON_REST.y, WEAPON_REST.z);
    // Arma provisional: cuerpo, cañón y empuñadura. Las cuatro armas propias llegan en la tarea 2.6.
    addBox(this.weapon, 'gun-body', gunMaterial, { x: 0, y: 0, z: 0 }, { x: 0.07, y: 0.1, z: 0.35 });
    addBox(this.weapon, 'gun-barrel', gunMaterial, { x: 0, y: 0.02, z: -0.24 }, { x: 0.035, y: 0.035, z: 0.2 });
    addBox(this.weapon, 'gun-grip', gunMaterial, { x: 0, y: -0.09, z: 0.08 }, { x: 0.06, y: 0.12, z: 0.07 });
    camera.addChild(this.weapon);
  }

  /** Velocidad horizontal suavizada del jugador, en metros por segundo. */
  get movementSpeed(): number {
    return this.speed;
  }

  /** Coloca la cámara y el arma para el frame actual. `dt` en segundos. */
  update(player: PlayerSnapshot, dt: number): void {
    this.time += dt;
    this.measureSpeed(player, dt);

    const factor = Math.min(MAX_BOB_FACTOR, this.speed / BALANCE.player.walkSpeed);
    this.phase += this.speed * dt * BOB_RADIANS_PER_METER;

    const bobY = Math.sin(this.phase * 2) * CAMERA_BOB_Y * factor;
    const swayX = Math.cos(this.phase) * CAMERA_SWAY_X * factor;
    const roll = Math.sin(this.phase) * CAMERA_ROLL_DEGREES * factor;

    // El vaivén lateral va a lo largo del eje derecho de la cámara.
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    this.camera.setPosition(
      player.position.x + rightX * swayX,
      player.position.y + BALANCE.player.eyeHeight + bobY,
      player.position.z + rightZ * swayX,
    );
    this.camera.setEulerAngles(player.pitch * pc.math.RAD_TO_DEG, player.yaw * pc.math.RAD_TO_DEG, roll);

    const breath = Math.sin(this.time * BREATH_FREQUENCY * Math.PI * 2) * BREATH_AMPLITUDE;
    this.weapon.setLocalPosition(
      WEAPON_REST.x + Math.cos(this.phase) * WEAPON_BOB_X * factor,
      WEAPON_REST.y - Math.abs(Math.sin(this.phase)) * WEAPON_BOB_Y * factor + breath,
      WEAPON_REST.z,
    );
    this.weapon.setLocalEulerAngles(0, 0, -Math.sin(this.phase) * WEAPON_ROLL_DEGREES * factor);
  }

  /**
   * Mide la velocidad con la distancia entre dos frames y la suaviza. La simulación va a 60 Hz,
   * así que en pantallas más rápidas hay frames sin movimiento: sin suavizar, el balanceo parpadearía.
   */
  private measureSpeed(player: PlayerSnapshot, dt: number): void {
    const { x, z } = player.position;
    if (this.lastX !== null && this.lastZ !== null && dt > 0) {
      const distance = Math.hypot(x - this.lastX, z - this.lastZ);
      const instant = distance > TELEPORT_DISTANCE ? 0 : distance / dt;
      this.speed += (instant - this.speed) * (1 - Math.exp(-dt / SPEED_SMOOTHING));
    }
    this.lastX = x;
    this.lastZ = z;
  }
}
