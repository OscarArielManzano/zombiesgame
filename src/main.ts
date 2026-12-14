import './presentation/hud/hud.css';
import './presentation/screens/screens.css';
import { AppFlow } from './app-flow';
import { parseDebugOptions } from './debug-options';
import { WebAudioPlayer } from './infrastructure/audio/web-audio-player';
import { sharedEnvironment } from './infrastructure/playcanvas/environment';
import { createGameApp } from './infrastructure/playcanvas/game-app';
import { surfaceTextures } from './infrastructure/playcanvas/surface-textures';
import { StatsOverlay } from './presentation/hud/stats-overlay';
import { SettingsStore } from './presentation/settings';

/**
 * Raíz de composición: crea lo que dura toda la aplicación (el motor gráfico, el audio y las
 * preferencias) y deja que `AppFlow` gestione el menú y las partidas.
 */
async function main(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  const statsElement = document.getElementById('hud-stats');
  const hudRoot = document.getElementById('hud');
  const screensRoot = document.getElementById('screens');
  if (
    !(canvas instanceof HTMLCanvasElement) ||
    !(statsElement instanceof HTMLElement) ||
    !(hudRoot instanceof HTMLElement) ||
    !(screensRoot instanceof HTMLElement)
  ) {
    throw new Error('Faltan #game-canvas, #hud-stats, #hud o #screens en index.html');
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

    // Las texturas se generan por código y tardan cerca de un segundo: se hace aquí, una vez,
    // y no al empezar cada partida.
    stats.showMessage('Generando texturas...');
    await new Promise((resolve) => setTimeout(resolve, 30));
    const device = game.app.graphicsDevice;
    surfaceTextures(device).preload();
    sharedEnvironment(device);

    new AppFlow({
      game,
      canvas,
      hudRoot,
      screensRoot,
      settings: new SettingsStore(),
      // El id del jugador local se fija al empezar cada partida.
      audio: new WebAudioPlayer({ localPlayerId: 0 }),
      stats,
      debug: parseDebugOptions(window.location.search),
    }).start();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    stats.showMessage(`Error al iniciar: ${message}`);
    throw error;
  }
}

void main();
