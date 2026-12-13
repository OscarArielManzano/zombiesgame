/** Intervalo en milisegundos entre actualizaciones del texto de estadísticas. */
const REFRESH_INTERVAL_MS = 500;

/**
 * Muestra FPS y tiempo por frame (requisito 9.2). Se llama una vez por frame desde la capa de
 * infraestructura. No depende de PlayCanvas.
 */
export class StatsOverlay {
  private readonly element: HTMLElement;
  private lastFrameTime: number | null = null;
  private frameCount = 0;
  private frameTimeSumMs = 0;
  private windowStart: number | null = null;
  private backendLabel = '';
  private details = '';

  constructor(element: HTMLElement) {
    this.element = element;
  }

  /** Líneas de diagnóstico que se añaden al final. El HUD del juego (tarea 2.7) las sustituirá. */
  setDetails(text: string): void {
    this.details = text;
  }

  /** Indica el backend gráfico activo, por ejemplo 'WEBGPU' o 'WEBGL2'. */
  setBackend(label: string): void {
    this.backendLabel = label;
  }

  /** Registra el final de un frame. Usa el reloj de alta resolución del navegador. */
  recordFrame(): void {
    const now = performance.now();

    if (this.lastFrameTime !== null) {
      const frameMs = now - this.lastFrameTime;
      this.frameTimeSumMs += frameMs;
      this.frameCount += 1;
    }
    this.lastFrameTime = now;

    if (this.windowStart === null) {
      this.windowStart = now;
      return;
    }

    const windowMs = now - this.windowStart;
    if (windowMs >= REFRESH_INTERVAL_MS && this.frameCount > 0) {
      const avgFrameMs = this.frameTimeSumMs / this.frameCount;
      const fps = 1000 / avgFrameMs;
      const backend = this.backendLabel ? `\n${this.backendLabel}` : '';
      const details = this.details ? `\n${this.details}` : '';
      this.element.textContent = `FPS ${fps.toFixed(1)}\nFrame ${avgFrameMs.toFixed(2)} ms${backend}${details}`;
      this.frameCount = 0;
      this.frameTimeSumMs = 0;
      this.windowStart = now;
    }
  }

  /** Muestra un texto fijo, por ejemplo un error o el backend gráfico. */
  showMessage(message: string): void {
    this.element.textContent = message;
  }
}
