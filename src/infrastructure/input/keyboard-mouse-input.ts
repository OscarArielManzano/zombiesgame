import type { Command } from '../../application/commands/commands';
import type { InputSource } from '../../application/ports/input-source';
import type { PlayerSnapshot, Snapshot } from '../../application/snapshot';
import { BALANCE } from '../../domain/config/balance';
import type { PurchaseTarget } from '../../domain/economy/economy';
import { distancePointAabbXZ, distanceXZ } from '../../domain/math/vec3';
import { lookDirection, MAX_PITCH } from '../../domain/movement/movement';
import type { EntityId } from '../../domain/world/types';

export interface KeyboardMouseInputOptions {
  /** Elemento que captura el ratón al hacer clic. */
  readonly canvas: HTMLElement;
  /** Jugador al que controla este dispositivo. */
  readonly playerId: EntityId;
  /** Estado actual, para saber el arma activa, qué se puede comprar y la orientación inicial. */
  readonly getSnapshot: () => Snapshot;
  /** Radianes por píxel de movimiento del ratón. */
  readonly sensitivity?: number;
  /** Se llama cuando el ratón queda capturado o liberado. */
  readonly onLockChange?: (locked: boolean) => void;
}

const DEFAULT_SENSITIVITY = 0.0022;

const FORWARD_KEYS = ['KeyW', 'ArrowUp'];
const BACK_KEYS = ['KeyS', 'ArrowDown'];
const LEFT_KEYS = ['KeyA', 'ArrowLeft'];
const RIGHT_KEYS = ['KeyD', 'ArrowRight'];
const SPRINT_KEYS = ['ShiftLeft', 'ShiftRight'];
/** Teclas del juego. Se les quita su efecto por defecto del navegador mientras el ratón está capturado. */
const GAME_KEYS = new Set([
  ...FORWARD_KEYS,
  ...BACK_KEYS,
  ...LEFT_KEYS,
  ...RIGHT_KEYS,
  ...SPRINT_KEYS,
  'KeyR',
  'KeyE',
  'KeyQ',
  'Digit1',
  'Digit2',
  'Space',
]);

type SwitchRequest = { readonly kind: 'toggle' } | { readonly kind: 'slot'; readonly index: number };

/**
 * Teclado y ratón a comandos (requisito 2.1): WASD mueve, Shift corre, el ratón mira, clic
 * izquierdo dispara, R recarga, E compra, 1 y 2 o la rueda o Q cambian de arma.
 *
 * Hace clic en el canvas para capturar el ratón. Mientras no está capturado, el personaje se
 * queda quieto y no dispara. Esc libera el ratón.
 */
export class KeyboardMouseInput implements InputSource {
  private readonly canvas: HTMLElement;
  private readonly playerId: EntityId;
  private readonly getSnapshot: () => Snapshot;
  private readonly sensitivity: number;
  private readonly onLockChange: ((locked: boolean) => void) | undefined;

  private readonly keysDown = new Set<string>();
  private firing = false;
  private locked = false;
  private yaw = 0;
  private pitch = 0;
  private oriented = false;

  private reloadRequested = false;
  private buyRequested = false;
  private switchRequest: SwitchRequest | null = null;
  private lastMove = '';

  constructor(options: KeyboardMouseInputOptions) {
    this.canvas = options.canvas;
    this.playerId = options.playerId;
    this.getSnapshot = options.getSnapshot;
    this.sensitivity = options.sensitivity ?? DEFAULT_SENSITIVITY;
    this.onLockChange = options.onLockChange;
    this.locked = document.pointerLockElement === this.canvas;

    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('blur', this.onBlur);
  }

  /** Quita todos los oyentes. */
  dispose(): void {
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mousedown', this.onMouseDown);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.onBlur);
  }

  poll(): readonly Command[] {
    const snapshot = this.getSnapshot();
    const me = snapshot.players.find((p) => p.id === this.playerId);
    if (!me?.alive || snapshot.gameOver) {
      this.clearRequests();
      return [];
    }
    if (!this.oriented) {
      this.yaw = me.yaw;
      this.pitch = me.pitch;
      this.oriented = true;
    }

    const commands: Command[] = [];
    const move = this.moveCommand();
    const moveKey = `${String(move.forward)}|${String(move.right)}|${String(move.sprint)}|${String(move.yaw)}|${String(move.pitch)}`;
    if (moveKey !== this.lastMove) {
      this.lastMove = moveKey;
      commands.push(move);
    }

    if (!this.locked) {
      this.clearRequests();
      return commands;
    }

    const switchTo = this.resolveSwitch(me);
    if (switchTo !== null) {
      commands.push({ type: 'switch_weapon', playerId: this.playerId, weaponId: switchTo });
    } else if (me.activeWeaponId !== null) {
      if (this.reloadRequested) {
        commands.push({ type: 'reload', playerId: this.playerId, weaponId: me.activeWeaponId });
      }
      if (this.firing) {
        const dir = lookDirection(this.yaw, this.pitch);
        commands.push({
          type: 'fire',
          playerId: this.playerId,
          weaponId: me.activeWeaponId,
          dirX: dir.x,
          dirY: dir.y,
          dirZ: dir.z,
        });
      }
    }

    if (this.buyRequested) {
      const target = this.purchaseTarget(me, snapshot);
      if (target) {
        commands.push({ type: 'buy', playerId: this.playerId, target });
      }
    }

    this.clearRequests();
    return commands;
  }

  private moveCommand(): Extract<Command, { type: 'move' }> {
    const active = this.locked;
    const axis = (positive: readonly string[], negative: readonly string[]): number =>
      (positive.some((k) => this.keysDown.has(k)) ? 1 : 0) - (negative.some((k) => this.keysDown.has(k)) ? 1 : 0);
    return {
      type: 'move',
      playerId: this.playerId,
      forward: active ? axis(FORWARD_KEYS, BACK_KEYS) : 0,
      right: active ? axis(RIGHT_KEYS, LEFT_KEYS) : 0,
      sprint: active && SPRINT_KEYS.some((k) => this.keysDown.has(k)),
      yaw: this.yaw,
      pitch: this.pitch,
    };
  }

  /** Arma a la que hay que cambiar, o null. */
  private resolveSwitch(me: PlayerSnapshot): EntityId | null {
    const request = this.switchRequest;
    if (!request) {
      return null;
    }
    if (request.kind === 'slot') {
      const weapon = me.weapons[request.index];
      return weapon && weapon.id !== me.activeWeaponId ? weapon.id : null;
    }
    return me.weapons.find((w) => w.id !== me.activeWeaponId)?.id ?? null;
  }

  /** Barrera cerrada o wall-buy más cercano dentro del alcance de compra. */
  private purchaseTarget(me: PlayerSnapshot, snapshot: Snapshot): PurchaseTarget | null {
    const range = BALANCE.player.buyRange;
    let best: PurchaseTarget | null = null;
    let bestDistance = Infinity;
    for (const barrier of snapshot.barriers) {
      if (barrier.open) {
        continue;
      }
      const d = distancePointAabbXZ(me.position, { min: barrier.min, max: barrier.max });
      if (d <= range && d < bestDistance) {
        best = { kind: 'barrier', barrierId: barrier.id };
        bestDistance = d;
      }
    }
    for (const wallBuy of snapshot.wallBuys) {
      const d = distanceXZ(me.position, wallBuy.position);
      if (d <= range && d < bestDistance) {
        best = { kind: 'wall_buy', wallBuyId: wallBuy.id };
        bestDistance = d;
      }
    }
    return best;
  }

  private clearRequests(): void {
    this.reloadRequested = false;
    this.buyRequested = false;
    this.switchRequest = null;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.locked && GAME_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) {
      return;
    }
    this.keysDown.add(event.code);
    switch (event.code) {
      case 'KeyR':
        this.reloadRequested = true;
        break;
      case 'KeyE':
        this.buyRequested = true;
        break;
      case 'KeyQ':
        this.switchRequest = { kind: 'toggle' };
        break;
      case 'Digit1':
        this.switchRequest = { kind: 'slot', index: 0 };
        break;
      case 'Digit2':
        this.switchRequest = { kind: 'slot', index: 1 };
        break;
      default:
        break;
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keysDown.delete(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.locked) {
      return;
    }
    // Mover el ratón a la derecha gira a la derecha: el yaw disminuye (ver `forwardXZ`).
    this.yaw -= event.movementX * this.sensitivity;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - event.movementY * this.sensitivity));
  };

  private readonly onMouseDown = (event: MouseEvent): void => {
    if (event.button !== 0) {
      return;
    }
    if (!this.locked) {
      if (event.target === this.canvas) {
        void this.canvas.requestPointerLock();
      }
      return;
    }
    this.firing = true;
  };

  private readonly onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.firing = false;
    }
  };

  private readonly onWheel = (event: WheelEvent): void => {
    if (this.locked && event.deltaY !== 0) {
      this.switchRequest = { kind: 'toggle' };
    }
  };

  private readonly onPointerLockChange = (): void => {
    this.locked = document.pointerLockElement === this.canvas;
    if (!this.locked) {
      this.firing = false;
    }
    this.onLockChange?.(this.locked);
  };

  private readonly onBlur = (): void => {
    this.keysDown.clear();
    this.firing = false;
  };
}
