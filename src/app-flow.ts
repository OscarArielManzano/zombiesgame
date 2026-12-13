import type { PlayerSnapshot, Snapshot } from './application/snapshot';
import type { DebugOptions } from './debug-options';
import type { WebAudioPlayer } from './infrastructure/audio/web-audio-player';
import type { GameApp } from './infrastructure/playcanvas/game-app';
import { Match } from './match';
import { StatsOverlay } from './presentation/hud/stats-overlay';
import { Screens } from './presentation/screens/screens';
import type { SettingsStore } from './presentation/settings';

/** Cuánto se espera tras caer el último jugador antes de mostrar los resultados, en milisegundos. */
const RESULTS_DELAY_MS = 1800;

/**
 * Estados de la aplicación:
 * - `menu`: sin partida, menú principal.
 * - `playing`: partida en marcha con el ratón capturado.
 * - `paused`: partida congelada. Se entra al soltar el ratón (Esc, Alt+Tab...).
 * - `ending`: cayó el último jugador. La escena sigue unos instantes antes de los resultados.
 * - `results`: pantalla de resultados sobre la escena final.
 */
type FlowState = 'menu' | 'playing' | 'paused' | 'ending' | 'results';

export interface AppFlowOptions {
  readonly game: GameApp;
  readonly canvas: HTMLCanvasElement;
  readonly hudRoot: HTMLElement;
  readonly screensRoot: HTMLElement;
  readonly settings: SettingsStore;
  readonly audio: WebAudioPlayer;
  readonly stats: StatsOverlay;
  readonly debug: DebugOptions;
}

/** Texto de diagnóstico, solo con `?debug`. */
function debugText(snapshot: Snapshot, me: PlayerSnapshot): string {
  const forward = { x: -Math.sin(me.yaw), z: -Math.cos(me.yaw) };
  const right = { x: Math.cos(me.yaw), z: -Math.sin(me.yaw) };
  let nearest = '-';
  let best = Infinity;
  for (const z of snapshot.zombies) {
    const dx = z.position.x - me.position.x;
    const dz = z.position.z - me.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < best) {
      best = distance;
      const bearing = (Math.atan2(dx * right.x + dz * right.z, dx * forward.x + dz * forward.z) * 180) / Math.PI;
      nearest = `${distance.toFixed(1)} m, rumbo ${bearing.toFixed(0)}°`;
    }
  }
  return (
    `Zombi cercano: ${nearest}\n` +
    `Pos ${me.position.x.toFixed(1)}, ${me.position.z.toFixed(1)} · mira ${((me.yaw * 180) / Math.PI).toFixed(0)}°, ${((me.pitch * 180) / Math.PI).toFixed(0)}°`
  );
}

/**
 * Ciclo de vida de la aplicación (tareas 2.8 y 2.9): menú, partida, pausa y resultados. Crea una
 * partida nueva con "Un jugador" y la libera al volver al menú o al jugar de nuevo.
 */
export class AppFlow {
  private readonly options: AppFlowOptions;
  private readonly screens: Screens;
  private state: FlowState = 'menu';
  private match: Match | null = null;
  private endedAt = 0;

  constructor(options: AppFlowOptions) {
    this.options = options;
    this.screens = new Screens(options.screensRoot, options.settings, {
      onPlay: () => {
        this.startMatch();
      },
      onResume: () => {
        this.resume();
      },
      onQuit: () => {
        this.quitToMenu();
      },
      onRetry: () => {
        this.startMatch();
      },
      onMenu: () => {
        this.quitToMenu();
      },
    });
  }

  /** Muestra el menú y arranca el bucle de la aplicación. */
  start(): void {
    this.screens.show('menu');
    const { app } = this.options.game;
    app.on('update', () => {
      this.update();
    });
    app.start();
  }

  private startMatch(): void {
    this.match?.dispose();
    const { audio, debug } = this.options;
    audio.resume();
    const seed = debug.seed ?? Math.floor(Math.random() * 0x7fffffff);
    const match = new Match({
      game: this.options.game,
      canvas: this.options.canvas,
      hudRoot: this.options.hudRoot,
      settings: this.options.settings,
      audio,
      seed,
      debug,
      onLockChange: (locked) => {
        // Soltar el ratón durante la partida la pausa. Al terminar la partida se suelta a propósito.
        if (!locked && this.state === 'playing') {
          this.pause();
        }
      },
    });
    this.match = match;
    this.state = 'playing';
    this.screens.hide();
    this.capture(match);
  }

  private pause(): void {
    this.state = 'paused';
    this.screens.show('pause');
  }

  private resume(): void {
    const match = this.match;
    if (!match) {
      return;
    }
    this.options.audio.resume();
    match.resume();
    this.state = 'playing';
    this.screens.hide();
    this.capture(match);
  }

  private quitToMenu(): void {
    this.match?.dispose();
    this.match = null;
    this.state = 'menu';
    this.screens.show('menu');
  }

  /** Captura el ratón. Si el navegador lo rechaza, deja la partida en pausa. */
  private capture(match: Match): void {
    void match.capture().then((captured) => {
      if (!captured && this.match === match && this.state === 'playing') {
        this.pause();
      }
    });
  }

  private update(): void {
    const match = this.match;
    if (!match) {
      return;
    }
    const simulate = this.state === 'playing' || this.state === 'ending';
    const snapshot = match.update(simulate);

    if (this.options.debug.enabled) {
      const me = snapshot.players.find((p) => p.id === match.playerId);
      if (me) {
        this.options.stats.setDetails(debugText(snapshot, me));
      }
    }

    if (this.state === 'playing' && match.isOver) {
      this.state = 'ending';
      this.endedAt = performance.now();
      document.exitPointerLock();
    }
    if (this.state === 'ending' && performance.now() - this.endedAt >= RESULTS_DELAY_MS) {
      this.state = 'results';
      this.screens.showResults(match.result);
    }
  }
}
