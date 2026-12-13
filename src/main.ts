import { createGameApp } from './infrastructure/playcanvas/game-app';
import { StatsOverlay } from './presentation/hud/stats-overlay';

/**
 * Raíz de composición: crea los adaptadores, los conecta y arranca la aplicación.
 */
async function main(): Promise<void> {
  const canvas = document.getElementById('game-canvas');
  const statsElement = document.getElementById('hud-stats');
  if (!(canvas instanceof HTMLCanvasElement) || !(statsElement instanceof HTMLElement)) {
    throw new Error('Faltan #game-canvas o #hud-stats en index.html');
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
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    stats.showMessage(`Error al iniciar: ${message}`);
    throw error;
  }
}

void main();
