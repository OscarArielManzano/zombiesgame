import './presentation/hud/hud.css';
import { GameSession } from './application/session/game-session';
import type { PlayerSnapshot, Snapshot } from './application/snapshot';
import { applyDebugOptions, parseDebugOptions } from './debug-options';
import { createWorldFromMap, spawnPlayer } from './domain/map/build-world';
import { LABORATORY } from './domain/map/laboratory';
import { WebAudioPlayer } from './infrastructure/audio/web-audio-player';
import { KeyboardMouseInput } from './infrastructure/input/keyboard-mouse-input';
import { createGameApp } from './infrastructure/playcanvas/game-app';
import { PlayCanvasRenderer } from './infrastructure/playcanvas/playcanvas-renderer';
import { SystemClock } from './infrastructure/time/system-clock';
import { Hud } from './presentation/hud/hud';
import { StatsOverlay } from './presentation/hud/stats-overlay';
import { loadSettings } from './presentation/settings';

/** Semilla de la partida. Una partida con la misma semilla y las mismas acciones es idéntica. */
const GAME_SEED = 1;
/** Tecla que muestra u oculta la mira. Las pantallas de opciones (tarea 2.8) harán lo mismo con un control. */
const CROSSHAIR_KEY = 'KeyX';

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
 * Raíz de composición: crea los adaptadores, los conecta y arranca la aplicación.
 * Hasta que exista el menú (tarea 2.8), la partida empieza al cargar.
 */
async function main(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  const statsElement = document.getElementById('hud-stats');
  const hintElement = document.getElementById('hint');
  const hudElement = document.getElementById('hud');
  if (
    !(canvas instanceof HTMLCanvasElement) ||
    !(statsElement instanceof HTMLElement) ||
    !(hintElement instanceof HTMLElement) ||
    !(hudElement instanceof HTMLElement)
  ) {
    throw new Error('Faltan #game-canvas, #hud-stats, #hint o #hud en index.html');
  }

  const stats = new StatsOverlay(statsElement);
  stats.showMessage('Iniciando...');
  const debug = parseDebugOptions(window.location.search);

  try {
    const game = await createGameApp(canvas, {
      onFrameEnd: () => {
        stats.recordFrame();
      },
    });
    stats.setBackend(game.deviceType.toUpperCase());

    const spawned = spawnPlayer(createWorldFromMap(LABORATORY, GAME_SEED), LABORATORY);
    const world = applyDebugOptions(spawned.world, spawned.playerId, debug);
    const session = new GameSession(world, new SystemClock());

    const audio = new WebAudioPlayer({ localPlayerId: spawned.playerId });
    const hud = new Hud(hudElement, { localPlayerId: spawned.playerId, settings: loadSettings() });
    const input = new KeyboardMouseInput({
      canvas,
      playerId: spawned.playerId,
      getSnapshot: () => session.snapshot,
      onLockChange: (locked) => {
        hintElement.style.display = locked ? 'none' : 'block';
        if (locked) {
          // Capturar el ratón es un gesto del usuario: el navegador deja iniciar el audio.
          audio.resume();
        }
      },
    });
    const renderer = new PlayCanvasRenderer({
      app: game.app,
      camera: game.camera,
      map: LABORATORY,
      localPlayerId: spawned.playerId,
    });

    document.addEventListener('keydown', (event) => {
      if (event.code === CROSSHAIR_KEY && !event.repeat) {
        hud.toggleCrosshair();
      }
    });

    session.subscribe((_snapshot, events) => {
      audio.play(events);
      renderer.handleEvents(events);
      hud.showEvents(events);
    });

    game.app.on('update', () => {
      for (const command of input.poll()) {
        session.submit(command);
      }
      session.update();
      const snapshot = session.renderSnapshot;
      renderer.render(snapshot);
      hud.update(snapshot);

      if (debug.enabled) {
        const me = snapshot.players.find((p) => p.id === spawned.playerId);
        if (me) {
          stats.setDetails(debugText(snapshot, me));
        }
      }
    });
    game.app.start();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    stats.showMessage(`Error al iniciar: ${message}`);
    throw error;
  }
}

void main();
