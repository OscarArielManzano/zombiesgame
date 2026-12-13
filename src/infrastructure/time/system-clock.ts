import type { Clock } from '../../application/ports/clock';

/** Reloj del navegador. `performance.now()` es monótono y no depende de la hora del sistema. */
export class SystemClock implements Clock {
  now(): number {
    return performance.now() / 1000;
  }
}
