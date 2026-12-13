import type { WeaponKind } from '../../domain/world/types';

/**
 * Recetas de sonido sintetizado. No hay archivos de audio: cada efecto es una ráfaga de ruido
 * filtrada y/o un tono con caída de frecuencia. Los sonidos definitivos llegan en la fase 4.
 */

export interface NoiseLayer {
  /** Duración en segundos. */
  readonly duration: number;
  readonly filter: BiquadFilterType;
  /** Frecuencia de corte inicial y final del filtro, en Hz. */
  readonly freqStart: number;
  readonly freqEnd: number;
  readonly gain: number;
  /** Segundos de retraso respecto al inicio del efecto. */
  readonly delay?: number;
}

export interface ToneLayer {
  readonly duration: number;
  readonly type: OscillatorType;
  /** Frecuencia inicial y final en Hz. */
  readonly freqStart: number;
  readonly freqEnd: number;
  readonly gain: number;
  readonly delay?: number;
}

export interface Recipe {
  readonly noise?: readonly NoiseLayer[];
  readonly tones?: readonly ToneLayer[];
}

/** Disparos: un chasquido de ruido y un golpe grave. Cada arma suena distinta. */
export const SHOT_RECIPES: Readonly<Record<WeaponKind, Recipe>> = {
  glock18: {
    noise: [{ duration: 0.09, filter: 'lowpass', freqStart: 4200, freqEnd: 1200, gain: 0.5 }],
    tones: [{ duration: 0.07, type: 'sine', freqStart: 170, freqEnd: 60, gain: 0.45 }],
  },
  shotgun: {
    noise: [
      { duration: 0.4, filter: 'lowpass', freqStart: 2200, freqEnd: 300, gain: 0.95 },
      { duration: 0.08, filter: 'highpass', freqStart: 1500, freqEnd: 1500, gain: 0.4 },
    ],
    tones: [{ duration: 0.3, type: 'sine', freqStart: 95, freqEnd: 32, gain: 0.9 }],
  },
  smg: {
    noise: [{ duration: 0.07, filter: 'lowpass', freqStart: 5000, freqEnd: 1800, gain: 0.38 }],
    tones: [{ duration: 0.05, type: 'sine', freqStart: 210, freqEnd: 90, gain: 0.35 }],
  },
  assault_rifle: {
    noise: [{ duration: 0.16, filter: 'lowpass', freqStart: 3400, freqEnd: 600, gain: 0.65 }],
    tones: [{ duration: 0.14, type: 'sine', freqStart: 125, freqEnd: 42, gain: 0.6 }],
  },
};

/** Chasquido metálico corto: cargador, cerrojo, cambio de arma. */
const CLICK: NoiseLayer = { duration: 0.035, filter: 'highpass', freqStart: 2500, freqEnd: 2500, gain: 0.35 };

export const RELOAD_RECIPE: Recipe = {
  noise: [
    { ...CLICK, delay: 0.1 },
    { ...CLICK, gain: 0.45, freqStart: 1800, freqEnd: 1800, delay: 0.75 },
  ],
};

export const SWITCH_RECIPE: Recipe = { noise: [{ ...CLICK, duration: 0.05 }] };

/** Impacto en un zombi. */
export const HIT_RECIPE: Recipe = {
  noise: [{ duration: 0.05, filter: 'lowpass', freqStart: 1500, freqEnd: 500, gain: 0.3 }],
  tones: [{ duration: 0.06, type: 'sine', freqStart: 140, freqEnd: 70, gain: 0.3 }],
};

/** Impacto en la cabeza: más agudo y seco. */
export const HEADSHOT_RECIPE: Recipe = {
  noise: [{ duration: 0.04, filter: 'highpass', freqStart: 2200, freqEnd: 2200, gain: 0.3 }],
  tones: [{ duration: 0.08, type: 'triangle', freqStart: 520, freqEnd: 260, gain: 0.3 }],
};

/** Muerte de un zombi. */
export const KILL_RECIPE: Recipe = {
  noise: [{ duration: 0.22, filter: 'lowpass', freqStart: 900, freqEnd: 150, gain: 0.55 }],
  tones: [{ duration: 0.25, type: 'sawtooth', freqStart: 90, freqEnd: 35, gain: 0.25 }],
};

/** Golpe de un zombi al jugador. */
export const HURT_RECIPE: Recipe = {
  noise: [{ duration: 0.18, filter: 'lowpass', freqStart: 700, freqEnd: 120, gain: 0.7 }],
  tones: [{ duration: 0.22, type: 'sine', freqStart: 80, freqEnd: 40, gain: 0.8 }],
};

export const PLAYER_DOWN_RECIPE: Recipe = {
  tones: [{ duration: 1.2, type: 'sawtooth', freqStart: 140, freqEnd: 30, gain: 0.35 }],
};

export const PURCHASE_OK_RECIPE: Recipe = {
  tones: [
    { duration: 0.12, type: 'sine', freqStart: 660, freqEnd: 660, gain: 0.3 },
    { duration: 0.2, type: 'sine', freqStart: 990, freqEnd: 990, gain: 0.3, delay: 0.1 },
  ],
};

export const PURCHASE_FAIL_RECIPE: Recipe = {
  tones: [{ duration: 0.16, type: 'square', freqStart: 130, freqEnd: 110, gain: 0.22 }],
};

export const WAVE_START_RECIPE: Recipe = {
  tones: [
    { duration: 0.9, type: 'sawtooth', freqStart: 110, freqEnd: 110, gain: 0.3 },
    { duration: 0.9, type: 'sawtooth', freqStart: 165, freqEnd: 165, gain: 0.18 },
  ],
};

export const WAVE_END_RECIPE: Recipe = {
  tones: [
    { duration: 0.35, type: 'sine', freqStart: 520, freqEnd: 520, gain: 0.25 },
    { duration: 0.5, type: 'sine', freqStart: 390, freqEnd: 390, gain: 0.25, delay: 0.3 },
  ],
};

export const GAME_OVER_RECIPE: Recipe = {
  tones: [{ duration: 2, type: 'sawtooth', freqStart: 100, freqEnd: 24, gain: 0.45 }],
};
