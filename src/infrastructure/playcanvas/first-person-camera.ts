import * as pc from 'playcanvas';
import type { PlayerSnapshot } from '../../application/snapshot';
import { BALANCE } from '../../domain/config/balance';
import type { WeaponKind } from '../../domain/world/types';
import type { LabMaterials } from './materials';
import { Recoil } from './recoil';
import { WeaponModels } from './weapon-models';
import { WEAPON_VIEW } from './weapon-view-config';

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

/** El arma apunta un poco hacia el centro de la pantalla, en grados. */
const WEAPON_TOE_IN_DEGREES = 3;
/** Segundos que dura el fogonazo. */
const FLASH_SECONDS = 0.05;
/** Segundos que tarda el arma en subir al sacarla. */
const RAISE_SECONDS = 0.28;
/** Constante de tiempo, en segundos, con la que baja y sube el arma al recargar. */
const RELOAD_DIP_SMOOTHING = 0.08;
/** Cuánto baja y se inclina el arma al recargar, en metros y grados. */
const RELOAD_DIP_Y = 0.13;
const RELOAD_DIP_PITCH = -32;
/** Cuánto baja y se inclina el arma mientras se saca, en metros y grados. */
const RAISE_DROP_Y = 0.32;
const RAISE_PITCH = -28;

const smoothstep = (t: number): number => t * t * (3 - 2 * t);

/**
 * Cámara en primera persona (requisitos 2.1 y 2.2).
 *
 * Coloca la cámara a la altura de los ojos del jugador y la orienta con su yaw y pitch. Al moverse
 * añade una sacudida de cámara (subida, vaivén lateral y balanceo) y mueve el arma con su propio
 * balanceo. Todo escala con la velocidad medida entre frames, así que parado solo queda un leve
 * movimiento de respiración.
 *
 * Dibuja el arma activa. Cada arma tiene su retroceso (ver `weapon-view-config.ts`), que se
 * dispara con `kick`, un fogonazo breve, y animaciones de recarga y de sacar el arma.
 */
export class FirstPersonCamera {
  private readonly camera: pc.Entity;
  private readonly weapon: pc.Entity;
  private readonly models: WeaponModels;
  private activeKind: WeaponKind | null = null;
  private phase = 0;
  private speed = 0;
  private time = 0;
  private readonly recoil = new Recoil();
  private flashRemaining = 0;
  private raise = 1;
  private reloadDip = 0;
  private lastX: number | null = null;
  private lastZ: number | null = null;

  constructor(camera: pc.Entity, materials: LabMaterials) {
    this.camera = camera;
    this.weapon = new pc.Entity('viewmodel');
    this.models = new WeaponModels(this.weapon, materials);
    camera.addChild(this.weapon);
  }

  /** Quita el arma de la cámara. La cámara en sí es de la aplicación y sigue existiendo. */
  dispose(): void {
    this.weapon.destroy();
  }

  /** Velocidad horizontal suavizada del jugador, en metros por segundo. */
  get movementSpeed(): number {
    return this.speed;
  }

  /** Arma que se está dibujando, o null si el jugador no tiene ninguna activa. */
  get shownWeapon(): WeaponKind | null {
    return this.activeKind;
  }

  /** Retroceso acumulado, en disparos. 0 en reposo. */
  get currentRecoil(): number {
    return this.recoil.value;
  }

  /** Registra un disparo del jugador: sacude el arma y enciende el fogonazo. */
  kick(kind: WeaponKind): void {
    if (kind !== this.activeKind) {
      return;
    }
    this.recoil.kick();
    this.flashRemaining = FLASH_SECONDS;
    this.models.setFlash(true);
  }

  /** Coloca la cámara y el arma para el frame actual. `dt` en segundos. */
  update(player: PlayerSnapshot, dt: number): void {
    this.time += dt;
    this.measureSpeed(player, dt);

    const active = player.weapons.find((w) => w.id === player.activeWeaponId);
    this.selectWeapon(active?.kind ?? null);
    this.weapon.enabled = active !== undefined;

    const factor = Math.min(MAX_BOB_FACTOR, this.speed / BALANCE.player.walkSpeed);
    this.phase += this.speed * dt * BOB_RADIANS_PER_METER;

    const bobY = Math.sin(this.phase * 2) * CAMERA_BOB_Y * factor;
    const swayX = Math.cos(this.phase) * CAMERA_SWAY_X * factor;
    const roll = Math.sin(this.phase) * CAMERA_ROLL_DEGREES * factor;

    const view = this.activeKind === null ? null : WEAPON_VIEW[this.activeKind];
    this.updateRecoil(view?.recovery ?? 10, dt);
    const recoil = this.recoil.value;
    this.raise = Math.min(1, this.raise + dt / RAISE_SECONDS);
    const reloadTarget = active?.reloading === true ? 1 : 0;
    this.reloadDip += (reloadTarget - this.reloadDip) * (1 - Math.exp(-dt / RELOAD_DIP_SMOOTHING));
    const lowered = 1 - smoothstep(this.raise);

    // El vaivén lateral va a lo largo del eje derecho de la cámara.
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    this.camera.setPosition(
      player.position.x + rightX * swayX,
      player.position.y + BALANCE.player.eyeHeight + bobY,
      player.position.z + rightZ * swayX,
    );
    const cameraKick = (view?.cameraKick ?? 0) * recoil;
    this.camera.setEulerAngles(player.pitch * pc.math.RAD_TO_DEG + cameraKick, player.yaw * pc.math.RAD_TO_DEG, roll);

    if (view) {
      const breath = Math.sin(this.time * BREATH_FREQUENCY * Math.PI * 2) * BREATH_AMPLITUDE;
      this.weapon.setLocalPosition(
        view.rest.x + Math.cos(this.phase) * WEAPON_BOB_X * factor,
        view.rest.y -
          Math.abs(Math.sin(this.phase)) * WEAPON_BOB_Y * factor +
          breath -
          RELOAD_DIP_Y * this.reloadDip -
          RAISE_DROP_Y * lowered,
        view.rest.z + view.kickBack * recoil,
      );
      this.weapon.setLocalEulerAngles(
        view.kickUp * recoil + RELOAD_DIP_PITCH * this.reloadDip + RAISE_PITCH * lowered,
        WEAPON_TOE_IN_DEGREES,
        -Math.sin(this.phase) * WEAPON_ROLL_DEGREES * factor,
      );
    }
  }

  private selectWeapon(kind: WeaponKind | null): void {
    if (kind === this.activeKind) {
      return;
    }
    const hadWeapon = this.activeKind !== null;
    this.activeKind = kind;
    this.recoil.reset();
    this.flashRemaining = 0;
    if (kind !== null) {
      this.models.show(kind);
      // Al cambiar de arma, la nueva sube desde abajo. Al aparecer por primera vez no hace falta.
      this.raise = hadWeapon ? 0 : 1;
    }
  }

  private updateRecoil(recovery: number, dt: number): void {
    this.recoil.decay(recovery, dt);
    if (this.flashRemaining > 0) {
      this.flashRemaining -= dt;
      if (this.flashRemaining <= 0) {
        this.models.setFlash(false);
      }
    }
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
