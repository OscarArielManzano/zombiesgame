import * as pc from 'playcanvas';
import type { Renderer } from '../../application/ports/renderer';
import type { Snapshot } from '../../application/snapshot';
import { BALANCE } from '../../domain/config/balance';
import type { DomainEvent } from '../../domain/events';
import type { MapDefinition } from '../../domain/map/map-types';
import type { EntityId } from '../../domain/world/types';
import { BarrierViews, WallBuyViews } from './dynamic-props';
import { FirstPersonCamera } from './first-person-camera';
import { buildMapGeometry } from './map-geometry';
import { LabMaterials } from './materials';
import { ZombiePool } from './zombie-pool';

/** Tope del paso de tiempo para la cámara, en segundos. Evita un salto tras una pausa. */
const MAX_FRAME_SECONDS = 0.1;

export interface PlayCanvasRendererOptions {
  readonly app: pc.AppBase;
  /** Entidad con el componente de cámara. El renderer la mueve cada frame. */
  readonly camera: pc.Entity;
  readonly map: MapDefinition;
  /** Jugador desde cuyos ojos se ve el mundo. */
  readonly localPlayerId: EntityId;
}

/**
 * Adaptador `Renderer` de PlayCanvas (tarea 2.4). Dibuja la geometría fija del mapa una vez y, en
 * cada frame, sincroniza con el snapshot la cámara, los zombies (con un pool), las barreras y los
 * wall-buys. Solo lee el snapshot: no conoce el dominio más allá de sus tipos.
 *
 * Los otros jugadores (multijugador, fase 3) todavía no se dibujan.
 */
export class PlayCanvasRenderer implements Renderer {
  private readonly localPlayerId: EntityId;
  private readonly materials = new LabMaterials();
  private readonly root: pc.Entity;
  private readonly mapRoot: pc.Entity;
  private readonly camera: FirstPersonCamera;
  private readonly zombies: ZombiePool;
  private readonly barriers: BarrierViews;
  private readonly wallBuys: WallBuyViews;
  private lastRenderTime: number | null = null;

  constructor(options: PlayCanvasRendererOptions) {
    this.localPlayerId = options.localPlayerId;
    this.mapRoot = buildMapGeometry(options.app, options.map, this.materials);
    this.root = new pc.Entity('dynamic');
    options.app.root.addChild(this.root);
    this.camera = new FirstPersonCamera(options.camera, this.materials);
    this.zombies = new ZombiePool(this.root, this.materials, BALANCE.waves.maxAliveZombies);
    this.barriers = new BarrierViews(this.root, this.materials);
    this.wallBuys = new WallBuyViews(this.root, this.materials);
  }

  /** Zombies que se están dibujando. Sirve para diagnóstico. */
  get visibleZombies(): number {
    return this.zombies.activeCount;
  }

  render(snapshot: Snapshot): void {
    const now = performance.now();
    const dt = this.lastRenderTime === null ? 0 : Math.min(MAX_FRAME_SECONDS, (now - this.lastRenderTime) / 1000);
    this.lastRenderTime = now;

    const me = snapshot.players.find((p) => p.id === this.localPlayerId);
    if (me) {
      this.camera.update(me, dt);
    }
    this.zombies.sync(snapshot.zombies);
    this.barriers.sync(snapshot.barriers);
    this.wallBuys.sync(snapshot.wallBuys);
  }

  /** Aplica el retroceso y el fogonazo cuando el jugador local dispara. */
  handleEvents(events: readonly DomainEvent[]): void {
    for (const event of events) {
      if (event.type === 'shot' && event.playerId === this.localPlayerId) {
        this.camera.kick(event.weaponKind);
      }
    }
  }

  dispose(): void {
    this.camera.dispose();
    this.root.destroy();
    this.mapRoot.destroy();
    this.materials.destroy();
  }
}
