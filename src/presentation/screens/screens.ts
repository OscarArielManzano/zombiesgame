import type { MatchResult } from '../../application/match-stats';
import { element } from '../dom';
import type { SettingsStore } from '../settings';

export interface ScreensHandlers {
  /** "Un jugador" en el menú (requisito 1.1). */
  readonly onPlay: () => void;
  /** "Reanudar" en la pausa. */
  readonly onResume: () => void;
  /** "Salir al menú" en la pausa. */
  readonly onQuit: () => void;
  /** "Jugar de nuevo" en los resultados. */
  readonly onRetry: () => void;
  /** "Menú principal" en los resultados. */
  readonly onMenu: () => void;
}

export type ScreenName = 'menu' | 'options' | 'pause' | 'results';

const TITLE = 'ZOMBIE WAVES';

const CONTROLS: readonly (readonly [keys: string, action: string])[] = [
  ['W A S D', 'Moverse'],
  ['Shift', 'Correr'],
  ['Ratón', 'Mirar'],
  ['Clic izquierdo', 'Disparar'],
  ['R', 'Recargar'],
  ['E', 'Comprar (puertas, armas y munición)'],
  ['1 · 2 · Q · rueda', 'Cambiar de arma'],
  ['F', 'Encender o apagar la linterna'],
  ['X', 'Mostrar u ocultar la mira'],
  ['Esc', 'Pausa'],
];

/** Segundos a "m:ss". */
export function formatDuration(totalSeconds: number): string {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = String(whole % 60).padStart(2, '0');
  return `${String(minutes)}:${seconds}`;
}

/**
 * Pantallas a pantalla completa (tarea 2.8): menú principal, opciones, pausa y resultados. Solo hay
 * una visible a la vez. No conocen el motor gráfico ni la simulación: avisan de lo que el jugador
 * elige con los `handlers` y quien las usa decide qué hacer.
 */
export class Screens {
  private readonly root: HTMLElement;
  private readonly settings: SettingsStore;
  private readonly handlers: ScreensHandlers;
  private readonly panels = new Map<ScreenName, HTMLElement>();
  private readonly crosshairBox: HTMLInputElement;
  private readonly resultTitle: HTMLElement;
  private readonly resultWave: HTMLElement;
  private readonly resultTime: HTMLElement;
  private readonly resultRows: HTMLElement;
  private current: ScreenName | null = null;
  private optionsFrom: 'menu' | 'pause' = 'menu';

  constructor(root: HTMLElement, settings: SettingsStore, handlers: ScreensHandlers) {
    this.root = root;
    this.settings = settings;
    this.handlers = handlers;

    this.buildMenu();
    this.crosshairBox = this.buildOptions();
    this.buildPause();
    const results = this.buildResults();
    this.resultTitle = results.title;
    this.resultWave = results.wave;
    this.resultTime = results.time;
    this.resultRows = results.rows;

    // La mira también se cambia con una tecla durante la partida: el cuadro refleja siempre el valor actual.
    this.settings.subscribe((value) => {
      this.crosshairBox.checked = value.crosshair;
    });
    this.hide();
  }

  get visible(): ScreenName | null {
    return this.current;
  }

  show(name: ScreenName): void {
    this.current = name;
    this.root.classList.add('visible');
    for (const [key, panel] of this.panels) {
      panel.classList.toggle('hidden', key !== name);
    }
    if (name === 'options') {
      this.crosshairBox.checked = this.settings.value.crosshair;
    }
    this.panels.get(name)?.querySelector('button')?.focus({ preventScroll: true });
  }

  hide(): void {
    this.current = null;
    this.root.classList.remove('visible');
    for (const panel of this.panels.values()) {
      panel.classList.add('hidden');
    }
  }

  /** Rellena y muestra los resultados de la partida (requisito 1.6). */
  showResults(result: MatchResult): void {
    this.resultTitle.textContent = 'HAS CAÍDO';
    this.resultWave.textContent = `Oleada alcanzada: ${String(result.wave)}`;
    this.resultTime.textContent = `Tiempo sobrevivido: ${formatDuration(result.durationSeconds)}`;
    this.resultRows.replaceChildren();
    for (const [index, player] of result.players.entries()) {
      const row = element('tr', '', this.resultRows);
      element('td', '', row, `Jugador ${String(index + 1)}`);
      element('td', 'num', row, String(player.kills));
      element('td', 'num', row, String(player.headshots));
      element('td', 'num points', row, String(player.pointsEarned));
    }
    this.show('results');
  }

  private panel(name: ScreenName, title: string): HTMLElement {
    const panel = element('section', `screen screen-${name} hidden`, this.root);
    element('h1', 'screen-title', panel, title);
    this.panels.set(name, panel);
    return panel;
  }

  private button(parent: HTMLElement, label: string, onClick: () => void, primary = false): HTMLButtonElement {
    const button = element('button', primary ? 'primary' : '', parent, label);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  private buildMenu(): void {
    const panel = this.panel('menu', TITLE);
    element('p', 'screen-subtitle', panel, 'Sobrevive a las oleadas en el laboratorio');
    this.button(panel, 'Un jugador', this.handlers.onPlay, true);
    this.button(panel, 'Opciones', () => {
      this.optionsFrom = 'menu';
      this.show('options');
    });
    const help = element('dl', 'controls', panel);
    for (const [keys, action] of CONTROLS) {
      element('dt', '', help, keys);
      element('dd', '', help, action);
    }
  }

  private buildOptions(): HTMLInputElement {
    const panel = this.panel('options', 'OPCIONES');
    const label = element('label', 'option', panel);
    const box = element('input', '', label);
    box.type = 'checkbox';
    box.checked = this.settings.value.crosshair;
    box.addEventListener('change', () => {
      this.settings.update({ crosshair: box.checked });
    });
    element('span', '', label, 'Mostrar la mira en el centro de la pantalla');
    this.button(panel, 'Volver', () => {
      this.show(this.optionsFrom);
    });
    return box;
  }

  private buildPause(): void {
    const panel = this.panel('pause', 'PAUSA');
    this.button(panel, 'Reanudar', this.handlers.onResume, true);
    this.button(panel, 'Opciones', () => {
      this.optionsFrom = 'pause';
      this.show('options');
    });
    this.button(panel, 'Salir al menú', this.handlers.onQuit);
  }

  private buildResults(): {
    readonly title: HTMLElement;
    readonly wave: HTMLElement;
    readonly time: HTMLElement;
    readonly rows: HTMLElement;
  } {
    const panel = this.panel('results', 'HAS CAÍDO');
    const title = panel.querySelector<HTMLElement>('.screen-title') ?? panel;
    const wave = element('p', 'result-wave', panel);
    const time = element('p', 'screen-subtitle', panel);
    const table = element('table', 'results', panel);
    const head = element('tr', '', element('thead', '', table));
    for (const heading of ['Jugador', 'Muertes', 'A la cabeza', 'Puntos ganados']) {
      element('th', '', head, heading);
    }
    const rows = element('tbody', '', table);
    this.button(panel, 'Jugar de nuevo', this.handlers.onRetry, true);
    this.button(panel, 'Menú principal', this.handlers.onMenu);
    return { title, wave, time, rows };
  }
}
