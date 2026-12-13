/** Retroceso acumulado máximo, en disparos. Limita el subfusil en ráfaga larga. */
export const MAX_RECOIL = 1.6;

/**
 * Retroceso de un arma como un valor que sube con cada disparo y baja solo. 1 equivale a un
 * disparo sin recuperar. En ráfaga se acumula hasta `MAX_RECOIL`. Cuánto se mueve el arma por cada
 * unidad lo define cada arma en `weapon-view-config.ts`. No depende del motor gráfico.
 */
export class Recoil {
  private current = 0;

  get value(): number {
    return this.current;
  }

  /** Suma un disparo. */
  kick(): void {
    this.current = Math.min(MAX_RECOIL, this.current + 1);
  }

  /** Recupera el arma. `recovery` es la rapidez en 1/s, `dt` el tiempo transcurrido en segundos. */
  decay(recovery: number, dt: number): void {
    this.current *= Math.exp(-Math.max(0, dt) * recovery);
    if (this.current < 1e-3) {
      this.current = 0;
    }
  }

  reset(): void {
    this.current = 0;
  }
}
