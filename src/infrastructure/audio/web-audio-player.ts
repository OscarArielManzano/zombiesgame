import type { AudioPort } from '../../application/ports/audio-port';
import type { DomainEvent } from '../../domain/events';
import type { EntityId } from '../../domain/world/types';
import {
  GAME_OVER_RECIPE,
  HEADSHOT_RECIPE,
  HIT_RECIPE,
  HURT_RECIPE,
  KILL_RECIPE,
  PLAYER_DOWN_RECIPE,
  PURCHASE_FAIL_RECIPE,
  PURCHASE_OK_RECIPE,
  RELOAD_RECIPE,
  SHOT_RECIPES,
  SWITCH_RECIPE,
  WAVE_END_RECIPE,
  WAVE_START_RECIPE,
  type Recipe,
} from './sound-recipes';

export interface WebAudioPlayerOptions {
  /** Jugador local. Sus acciones suenan a todo volumen y las de los demás más bajas. */
  readonly localPlayerId: EntityId;
  /** Volumen general, de 0 a 1. */
  readonly volume?: number;
}

/** Volumen relativo de los disparos de otros jugadores. */
const REMOTE_SHOT_GAIN = 0.45;
/** Segundos de ruido blanco que se reutilizan para todos los efectos. */
const NOISE_SECONDS = 1;
/** Margen para empezar un sonido, para no programarlo en el pasado. */
const START_MARGIN = 0.005;
/** Mínimo de ganancia al que bajan las envolventes. No puede ser 0 en una rampa exponencial. */
const SILENCE = 0.0001;

/**
 * Reproduce los efectos de sonido a partir de eventos (tarea 2.6). Los sonidos se sintetizan con
 * WebAudio: ruido filtrado y tonos, sin archivos (ver `sound-recipes.ts`).
 *
 * Los navegadores no dejan sonar audio hasta que el usuario interactúa con la página. Llama a
 * `resume()` desde un gesto (por ejemplo, al capturar el ratón). Mientras el contexto no esté en
 * marcha, los eventos se descartan en lugar de acumularse y sonar todos de golpe después.
 */
export class WebAudioPlayer implements AudioPort {
  private localPlayerId: EntityId;
  private readonly volume: number;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private unavailable = false;

  constructor(options: WebAudioPlayerOptions) {
    this.localPlayerId = options.localPlayerId;
    this.volume = Math.min(1, Math.max(0, options.volume ?? 0.6));
  }

  /** Cambia el jugador local. El contexto de audio se comparte entre partidas. */
  setLocalPlayer(playerId: EntityId): void {
    this.localPlayerId = playerId;
  }

  /** Crea el contexto de audio si hace falta y lo reanuda. Llamar desde un gesto del usuario. */
  resume(): void {
    const context = this.ensureContext();
    if (context && context.state !== 'running') {
      void context.resume();
    }
  }

  play(events: readonly DomainEvent[]): void {
    // Sin gesto previo no se crea el contexto: Chrome lo dejaría suspendido y avisaría en consola.
    const context = this.context;
    if (!context || context.state !== 'running') {
      return;
    }
    for (const event of events) {
      this.playEvent(event);
    }
  }

  private playEvent(event: DomainEvent): void {
    const local = this.localPlayerId;
    switch (event.type) {
      case 'shot':
        this.playRecipe(SHOT_RECIPES[event.weaponKind], event.playerId === local ? 1 : REMOTE_SHOT_GAIN);
        break;
      case 'reload_start':
        if (event.playerId === local) {
          this.playRecipe(RELOAD_RECIPE);
        }
        break;
      case 'weapon_switched':
        if (event.playerId === local) {
          this.playRecipe(SWITCH_RECIPE);
        }
        break;
      case 'hit':
        if (event.playerId === local) {
          this.playRecipe(event.headshot ? HEADSHOT_RECIPE : HIT_RECIPE);
        }
        break;
      case 'kill':
        if (event.playerId === local) {
          this.playRecipe(KILL_RECIPE);
        }
        break;
      case 'zombie_attack':
        if (event.playerId === local) {
          this.playRecipe(HURT_RECIPE);
        }
        break;
      case 'player_down':
        if (event.playerId === local) {
          this.playRecipe(PLAYER_DOWN_RECIPE);
        }
        break;
      case 'purchase_result':
        if (event.playerId === local) {
          this.playRecipe(event.success ? PURCHASE_OK_RECIPE : PURCHASE_FAIL_RECIPE);
        }
        break;
      case 'wave_start':
        this.playRecipe(WAVE_START_RECIPE);
        break;
      case 'wave_end':
        this.playRecipe(WAVE_END_RECIPE);
        break;
      case 'game_over':
        this.playRecipe(GAME_OVER_RECIPE);
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.context || this.unavailable) {
      return this.context;
    }
    if (typeof AudioContext === 'undefined') {
      this.unavailable = true;
      return null;
    }
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = this.volume;
    master.connect(context.destination);

    const length = Math.floor(context.sampleRate * NOISE_SECONDS);
    const noise = context.createBuffer(1, length, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.context = context;
    this.master = master;
    this.noise = noise;
    return context;
  }

  private playRecipe(recipe: Recipe, gainScale = 1): void {
    const { context, master, noise } = this;
    if (!context || !master || !noise) {
      return;
    }
    const now = context.currentTime + START_MARGIN;

    for (const layer of recipe.noise ?? []) {
      const start = now + (layer.delay ?? 0);
      const source = context.createBufferSource();
      source.buffer = noise;
      const filter = context.createBiquadFilter();
      filter.type = layer.filter;
      filter.frequency.setValueAtTime(layer.freqStart, start);
      if (layer.freqEnd !== layer.freqStart) {
        filter.frequency.exponentialRampToValueAtTime(layer.freqEnd, start + layer.duration);
      }
      const gain = this.envelope(layer.gain * gainScale, start, layer.duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      // Cada ráfaga empieza en un punto distinto del ruido para que no suene idéntica.
      const offset = Math.random() * (NOISE_SECONDS - layer.duration);
      source.start(start, offset, layer.duration);
    }

    for (const layer of recipe.tones ?? []) {
      const start = now + (layer.delay ?? 0);
      const oscillator = context.createOscillator();
      oscillator.type = layer.type;
      oscillator.frequency.setValueAtTime(layer.freqStart, start);
      if (layer.freqEnd !== layer.freqStart) {
        oscillator.frequency.exponentialRampToValueAtTime(layer.freqEnd, start + layer.duration);
      }
      const gain = this.envelope(layer.gain * gainScale, start, layer.duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(start);
      oscillator.stop(start + layer.duration + 0.02);
    }
  }

  /** Ganancia que sube de golpe y cae exponencialmente a silencio. */
  private envelope(peak: number, start: number, duration: number): GainNode {
    const gain = (this.context as AudioContext).createGain();
    gain.gain.setValueAtTime(Math.max(peak, SILENCE), start);
    gain.gain.exponentialRampToValueAtTime(SILENCE, start + duration);
    return gain;
  }
}
