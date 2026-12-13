/** Preferencias del jugador que se guardan entre partidas. */
export interface Settings {
  /** Mira en el centro de la pantalla. Activa por defecto (requisito 8.4). */
  readonly crosshair: boolean;
}

export const DEFAULT_SETTINGS: Settings = { crosshair: true };

const STORAGE_KEY = 'zombiewaves.settings';

/** Parte de `Storage` que se usa. Permite sustituirlo en pruebas. */
export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Lee las preferencias. Si no hay nada guardado o está dañado, devuelve las predeterminadas. */
export function loadSettings(storage: SettingsStorage | null = browserStorage()): Settings {
  if (!storage) {
    return DEFAULT_SETTINGS;
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) {
      return DEFAULT_SETTINGS;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'crosshair' in parsed && typeof parsed.crosshair === 'boolean') {
      return { crosshair: parsed.crosshair };
    }
  } catch {
    // JSON dañado o almacenamiento bloqueado: se usan las predeterminadas.
  }
  return DEFAULT_SETTINGS;
}

/** Guarda las preferencias. Si el navegador bloquea el almacenamiento, no hace nada. */
export function saveSettings(settings: Settings, storage: SettingsStorage | null = browserStorage()): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Modo privado o cuota llena: la preferencia vale solo para esta sesión.
  }
}

function browserStorage(): SettingsStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
