/**
 * Generador aleatorio con semilla (mulberry32). El estado es un entero de 32 bits que vive dentro
 * de `World`, así que con la misma semilla y los mismos comandos el resultado es idéntico.
 * Las funciones son puras: devuelven el valor y el estado siguiente.
 */
export type RngState = number;

export interface RngResult<T> {
  readonly value: T;
  readonly state: RngState;
}

export function createRngState(seed: number): RngState {
  return seed | 0;
}

/** Número en [0, 1). */
export function nextFloat(state: RngState): RngResult<number> {
  const next = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next };
}

/** Número en [min, max). */
export function nextRange(state: RngState, min: number, max: number): RngResult<number> {
  const r = nextFloat(state);
  return { value: min + r.value * (max - min), state: r.state };
}

/** Entero en [min, maxExclusive). */
export function nextInt(state: RngState, min: number, maxExclusive: number): RngResult<number> {
  const r = nextFloat(state);
  return { value: min + Math.floor(r.value * (maxExclusive - min)), state: r.state };
}
