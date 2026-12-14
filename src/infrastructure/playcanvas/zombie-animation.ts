/**
 * Pose de un zombi en un instante (fase 4). Es una caminata procedural sin esqueleto: las piernas
 * se balancean, los brazos cuelgan estirados hacia delante y el cuerpo se inclina y sube y baja al
 * ritmo del paso. Es una función pura de datos, sin motor gráfico, para poder probarla en Node.
 * Los ángulos están en grados y rotan alrededor del eje X local: positivo lleva la extremidad
 * hacia delante (-Z local).
 */
export interface ZombiePose {
  readonly legLeft: number;
  readonly legRight: number;
  readonly armLeft: number;
  readonly armRight: number;
  /** Inclinación del torso hacia delante. */
  readonly lean: number;
  /** Giro lateral de la cabeza. */
  readonly headTurn: number;
  /** Cuánto sube el cuerpo, en metros. */
  readonly bob: number;
}

/** Brazos casi horizontales hacia delante, como en el zombi clásico. */
const ARM_BASE = 80;
const MAX_WALK = 1.4;
const TWO_PI = Math.PI * 2;

/**
 * @param seconds Tiempo transcurrido, en segundos.
 * @param phase Desfase propio del zombi, para que no caminen todos a la vez.
 * @param walk Cuánto camina, de 0 (quieto o atacando) a 1 (paso normal). Admite hasta 1,4 si corre.
 */
export function zombiePose(seconds: number, phase: number, walk: number): ZombiePose {
  const w = Math.min(MAX_WALK, Math.max(0, Number.isFinite(walk) ? walk : 0));
  // Frecuencia del paso: más rápido cuanto más corre.
  const stride = (1 + 0.9 * w) * TWO_PI * seconds + phase;
  const step = Math.sin(stride);

  const legSwing = 34 * Math.min(w, 1);
  const armSway = 8 + 6 * w;
  // Quieto, los brazos se agitan: es el gesto de atacar.
  const flail = Math.sin(seconds * 9 + phase) * 22 * Math.max(0, 1 - w * 2);

  return {
    legLeft: step * legSwing,
    legRight: -step * legSwing,
    armLeft: ARM_BASE - 6 * w + Math.sin(stride + Math.PI) * armSway + flail,
    armRight: ARM_BASE - 6 * w + Math.sin(stride * 0.8 + phase) * armSway - flail,
    lean: 5 + 9 * w + Math.sin(seconds * 1.3 + phase) * 3,
    headTurn: Math.sin(seconds * 0.9 + phase * 1.7) * 9,
    bob: Math.abs(step) * 0.045 * Math.min(w, 1),
  };
}

/** Suaviza la velocidad medida de un zombi a un valor de caminata de 0 a `MAX_WALK`. */
export function walkFromSpeed(metersPerSecond: number): number {
  if (!Number.isFinite(metersPerSecond) || metersPerSecond <= 0) {
    return 0;
  }
  return Math.min(MAX_WALK, metersPerSecond / 2);
}
