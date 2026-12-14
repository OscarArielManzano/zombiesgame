import { MatchStats, type MatchResult } from './application/match-stats';
import { GameSession, TICK_DT } from './application/session/game-session';
import type { Snapshot } from './application/snapshot';
import { applyDebugOptions, type DebugOptions } from './debug-options';
import { createWorldFromMap, spawnPlayer } from './domain/map/build-world';
import { LABORATORY } from './domain/map/laboratory';
import type { EntityId } from './domain/world/types';
import type { WebAudioPlayer } from './infrastructure/audio/web-audio-player';
import { KeyboardMouseInput } from './infrastructure/input/keyboard-mouse-input';
import type { GameApp } from './infrastructure/playcanvas/game-app';
import { PlayCanvasRenderer } from './infrastructure/playcanvas/playcanvas-renderer';
import { SystemClock } from './infrastructure/time/system-clock';
import { Hud } from './presentation/hud/hud';
import { WEAPON_NAMES } from './presentation/labels';
import type { SettingsStore } from './presentation/settings';

/** Tecla que muestra u oculta la mira durante la partida. */
const CROSSHAIR_KEY = 'KeyX';
/** Tecla que enciende o apaga la linterna. */
const FLASHLIGHT_KEY = 'KeyF';

export interface MatchOptions {
  readonly game: GameApp;
  readonly canvas: HTMLCanvasElement;
  /** Contenedor donde el HUD dibuja sus elementos. */
  readonly hudRoot: HTMLElement;
  readonly settings: SettingsStore;
  /** Audio compartido entre partidas: el navegador limita los contextos de audio. */
  readonly audio: WebAudioPlayer;
  readonly seed: number;
  readonly debug: DebugOptions;
  /** Se llama cuando el ratón se captura o se libera. */
  readonly onLockChange: (locked: boolean) => void;
}

/**
 * Una partida en curso: el mundo, la sesión de juego, la entrada, el renderer y el HUD, creados al
 * empezar y liberados con `dispose` al terminar. Cada partida arranca de cero (requisito 3.5).
 */
export class Match {
  readonly playerId: EntityId;
  private readonly session: GameSession;
  private readonly input: KeyboardMouseInput;
  private readonly renderer: PlayCanvasRenderer;
  private readonly hud: Hud;
  private readonly stats: MatchStats;
  private readonly unsubscribe: () => void;
  private over = false;
  private finalWave = 0;

  constructor(options: MatchOptions) {
    const spawned = spawnPlayer(createWorldFromMap(LABORATORY, options.seed), LABORATORY);
    this.playerId = spawned.playerId;
    const world = applyDebugOptions(spawned.world, this.playerId, options.debug);
    this.session = new GameSession(world, new SystemClock());
    this.stats = new MatchStats([this.playerId]);

    options.audio.setLocalPlayer(this.playerId);
    this.hud = new Hud(options.hudRoot, { localPlayerId: this.playerId, settings: options.settings });
    this.input = new KeyboardMouseInput({
      canvas: options.canvas,
      playerId: this.playerId,
      getSnapshot: () => this.session.snapshot,
      onLockChange: options.onLockChange,
    });
    this.renderer = new PlayCanvasRenderer({
      app: options.game.app,
      camera: options.game.camera,
      map: LABORATORY,
      localPlayerId: this.playerId,
      weaponNames: WEAPON_NAMES,
    });

    this.unsubscribe = this.session.subscribe((_snapshot, events) => {
      options.audio.play(events);
      this.renderer.handleEvents(events);
      this.hud.showEvents(events);
      this.stats.record(events);
      for (const event of events) {
        if (event.type === 'game_over') {
          this.over = true;
          this.finalWave = event.wave;
        }
      }
    });
    document.addEventListener('keydown', this.onKeyDown);
  }

  /** true cuando han caído todos los jugadores (requisito 1.6). */
  get isOver(): boolean {
    return this.over;
  }

  /** Resultados de la partida. Solo tienen sentido cuando `isOver` es true. */
  get result(): MatchResult {
    return this.stats.result(this.finalWave, this.session.state.tick * TICK_DT);
  }

  /** Pide capturar el ratón. Debe llamarse desde un gesto del usuario. */
  capture(): Promise<boolean> {
    return this.input.capture();
  }

  /** Reanuda tras una pausa sin recuperar de golpe el tiempo parado. */
  resume(): void {
    this.session.resync();
  }

  /**
   * Avanza un frame. Con `simulate` falso (pausa) no lee la entrada ni avanza la simulación, pero
   * sigue dibujando. Devuelve el snapshot dibujado.
   */
  update(simulate: boolean): Snapshot {
    if (simulate) {
      for (const command of this.input.poll()) {
        this.session.submit(command);
      }
      this.session.update();
    }
    const snapshot = this.session.renderSnapshot;
    this.renderer.render(snapshot);
    this.hud.update(snapshot);
    return snapshot;
  }

  dispose(): void {
    document.removeEventListener('keydown', this.onKeyDown);
    this.unsubscribe();
    this.input.dispose();
    this.renderer.dispose();
    this.hud.dispose();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat) {
      return;
    }
    if (event.code === CROSSHAIR_KEY) {
      this.hud.toggleCrosshair();
    } else if (event.code === FLASHLIGHT_KEY) {
      this.renderer.toggleFlashlight();
    }
  };
}
