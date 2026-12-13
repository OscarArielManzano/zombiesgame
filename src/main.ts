import { GameSession } from './application/session/game-session';
import type { PlayerSnapshot, Snapshot } from './application/snapshot';
import { createWorldFromMap, spawnPlayer } from './domain/map/build-world';
import { LABORATORY } from './domain/map/laboratory';
import { createGameApp } from './infrastructure/playcanvas/game-app';
import { PlayCanvasRenderer } from './infrastructure/playcanvas/playcanvas-renderer';
import { KeyboardMouseInput } from './infrastructure/input/keyboard-mouse-input';
import { SystemClock } from './infrastructure/time/system-clock';
import { StatsOverlay } from './presentation/hud/stats-overlay';

/** Semilla de la partida. Una partida con la misma semilla y las mismas acciones es idéntica. */
const GAME_SEED = 1;

/** Texto de diagnóstico mientras no existe el HUD (tarea 2.7). */
function debugText(snapshot: Snapshot, me: PlayerSnapshot): string {
  const weapon = me.weapons.find((w) => w.id === me.activeWeaponId);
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
    `Oleada ${String(snapshot.wave.number)} (${snapshot.wave.phase}) · zombies ${String(snapshot.wave.zombiesRemaining)}\n` +
    `Vida ${me.health.toFixed(0)} · puntos ${String(me.points)}\n` +
    `Arma ${weapon ? `${weapon.kind} ${String(weapon.ammoInMagazine)}/${String(weapon.ammoReserve)}${weapon.reloading ? ' (recarga)' : ''}` : '-'}\n` +
    `Zombi cercano: ${nearest}\n` +
    `Pos ${me.position.x.toFixed(1)}, ${me.position.z.toFixed(1)} · mira ${((me.yaw * 180) / Math.PI).toFixed(0)}°, ${((me.pitch * 180) / Math.PI).toFixed(0)}°`
  );
}

/**
 * Raíz de composición: crea los adaptadores, los conecta y arranca la aplicación.
 * Hasta que existan el menú y el HUD (tareas 2.7 y 2.8), la partida empieza al cargar.
 */
async function main(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  const statsElement = document.getElementById('hud-stats');
  const hintElement = document.getElementById('hint');
  if (
    !(canvas instanceof HTMLCanvasElement) ||
    !(statsElement instanceof HTMLElement) ||
    !(hintElement instanceof HTMLElement)
  ) {
    throw new Error('Faltan #game-canvas, #hud-stats o #hint en index.html');
  }

  const stats = new StatsOverlay(statsElement);
  stats.showMessage('Iniciando...');

  try {
    const game = await createGameApp(canvas, {
      onFrameEnd: () => {
        stats.recordFrame();
      },
    });
    stats.setBackend(game.deviceType.toUpperCase());

    const spawned = spawnPlayer(createWorldFromMap(LABORATORY, GAME_SEED), LABORATORY);
    const session = new GameSession(spawned.world, new SystemClock());

    const input = new KeyboardMouseInput({
      canvas,
      playerId: spawned.playerId,
      getSnapshot: () => session.snapshot,
      onLockChange: (locked) => {
        hintElement.style.display = locked ? 'none' : 'block';
      },
    });
    const renderer = new PlayCanvasRenderer({
      app: game.app,
      camera: game.camera,
      map: LABORATORY,
      localPlayerId: spawned.playerId,
    });

    game.app.on('update', () => {
      for (const command of input.poll()) {
        session.submit(command);
      }
      session.update();
      const snapshot = session.renderSnapshot;
      renderer.render(snapshot);

      const me = snapshot.players.find((p) => p.id === spawned.playerId);
      if (me) {
        stats.setDetails(debugText(snapshot, me));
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
