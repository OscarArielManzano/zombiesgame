/**
 * Parámetros del post-proceso de primera persona (requisito 8.1).
 * Cada efecto se controla con su intensidad. Un valor de 0 desactiva el efecto.
 */
export interface PostProcessSettings {
  /** Fuerza de la distorsión de ojo de pez. Rango típico 0 a 0.5. */
  readonly fisheye: number;
  /** Separación de canales RGB en coordenadas UV. Rango típico 0 a 0.01. */
  readonly chromaticAberration: number;
  /** Amplitud del grano. Rango típico 0 a 0.1. */
  readonly grain: number;
  /** Oscurecimiento de bordes. Rango típico 0 a 1. */
  readonly vignette: number;
}

export const POST_PROCESS_SETTINGS: PostProcessSettings = {
  fisheye: 0.18,
  chromaticAberration: 0.0025,
  grain: 0.05,
  vignette: 0.4,
};
