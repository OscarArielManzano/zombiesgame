import { findNearbyPurchase, type PurchaseOffer } from '../../application/nearby-purchase';
import type { PlayerSnapshot, Snapshot } from '../../application/snapshot';
import { BALANCE } from '../../domain/config/balance';
import type { DomainEvent } from '../../domain/events';
import type { EntityId } from '../../domain/world/types';
import { purchaseFailureText, WEAPON_NAMES } from '../labels';
import { DEFAULT_SETTINGS, saveSettings, type Settings } from '../settings';

export interface HudOptions {
  /** Jugador cuyo estado se muestra. */
  readonly localPlayerId: EntityId;
  /** Preferencias iniciales. La mira se puede cambiar después con `setCrosshairVisible`. */
  readonly settings?: Settings;
}

/** Cuánto dura un mensaje corto en pantalla, en milisegundos. */
const MESSAGE_MS = 2400;
/** Cuánto dura el cartel de inicio de oleada. */
const BANNER_MS = 2600;
/** Cuánto dura el destello rojo al recibir un golpe. */
const HURT_MS = 250;
/** Por debajo de esta fracción de vida, la barra se pone en rojo. */
const LOW_HEALTH_FRACTION = 0.35;
/** Por debajo de esta fracción del cargador, la munición se pone en rojo. */
const LOW_AMMO_FRACTION = 0.25;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) {
    node.textContent = text;
  }
  parent.appendChild(node);
  return node;
}

/** Texto de un nodo que solo se reescribe cuando cambia, para no tocar el DOM en cada frame. */
class TextField {
  private readonly node: HTMLElement;
  private last = '';

  constructor(node: HTMLElement) {
    this.node = node;
  }

  set(text: string): void {
    if (text !== this.last) {
      this.last = text;
      this.node.textContent = text;
    }
  }
}

function offerText(offer: PurchaseOffer, replaces: boolean): string {
  switch (offer.kind) {
    case 'barrier':
      return `E · Abrir puerta · ${String(offer.cost)}`;
    case 'weapon':
      return `E · Comprar ${WEAPON_NAMES[offer.weaponKind]} · ${String(offer.cost)}${replaces ? ' · reemplaza tu arma extra' : ''}`;
    case 'ammo':
      return `E · Munición de ${WEAPON_NAMES[offer.weaponKind]} · ${String(offer.cost)}`;
  }
}

/**
 * HUD mínimo en DOM (tarea 2.7, requisito 8.4): vida, munición y armas, puntos, oleada y mira.
 * Además avisa de lo que se puede comprar y explica por qué se rechaza una compra (requisito 4.4).
 *
 * Solo lee snapshots y eventos: no conoce el motor gráfico ni el estado interno del dominio.
 * La mira está activa por defecto y se puede quitar (ver `setCrosshairVisible`).
 */
export class Hud {
  private readonly localPlayerId: EntityId;
  private settings: Settings;

  private readonly vignette: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly crosshair: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly message: HTMLElement;
  private readonly health: HTMLElement;
  private readonly healthFill: HTMLElement;
  private readonly ammo: HTMLElement;
  private readonly slots: HTMLElement[] = [];

  private readonly waveNumber: TextField;
  private readonly waveInfo: TextField;
  private readonly points: TextField;
  private readonly bannerText: TextField;
  private readonly promptText: TextField;
  private readonly messageText: TextField;
  private readonly healthValue: TextField;
  private readonly ammoMagazine: TextField;
  private readonly ammoReserve: TextField;
  private readonly reload: TextField;
  private readonly slotText: TextField[] = [];

  private lastPoints = 0;
  private lastHealthWidth = '';
  private bannerUntil = 0;
  private messageUntil = 0;
  private hurtUntil = 0;
  private wasAlive = true;

  constructor(root: HTMLElement, options: HudOptions) {
    this.localPlayerId = options.localPlayerId;
    this.settings = options.settings ?? DEFAULT_SETTINGS;

    this.vignette = element('div', 'hud-vignette', root);

    const wave = element('div', 'hud-wave', root);
    this.waveNumber = new TextField(element('div', 'hud-wave-number', wave));
    this.waveInfo = new TextField(element('div', 'hud-wave-info', wave));

    const points = element('div', 'hud-points', root);
    element('div', 'hud-points-label', points, 'PUNTOS');
    this.points = new TextField(element('div', 'hud-points-value', points));

    this.banner = element('div', 'hud-banner', root);
    this.bannerText = new TextField(this.banner);

    this.crosshair = element('div', 'hud-crosshair', root);
    for (const part of ['dot', 'up', 'down', 'left', 'right']) {
      element('i', part, this.crosshair);
    }

    this.prompt = element('div', 'hud-prompt hidden', root);
    this.promptText = new TextField(this.prompt);
    this.message = element('div', 'hud-message hidden', root);
    this.messageText = new TextField(this.message);

    this.health = element('div', 'hud-health', root);
    const healthLabel = element('div', 'hud-health-label', this.health);
    element('span', '', healthLabel, 'VIDA');
    this.healthValue = new TextField(element('span', 'hud-health-value', healthLabel));
    this.healthFill = element('div', 'hud-health-fill', element('div', 'hud-health-track', this.health));

    const weapons = element('div', 'hud-weapons', root);
    const slots = element('div', 'hud-slots', weapons);
    for (let i = 0; i < BALANCE.player.maxWeapons; i++) {
      const slot = element('div', 'hud-slot hidden', slots);
      this.slots.push(slot);
      this.slotText.push(new TextField(slot));
    }
    this.reload = new TextField(element('div', 'hud-reload', weapons));
    this.ammo = element('div', 'hud-ammo', weapons);
    this.ammoMagazine = new TextField(element('span', 'hud-ammo-magazine', this.ammo));
    this.ammoReserve = new TextField(element('span', 'hud-ammo-reserve', this.ammo));

    this.applyCrosshair();
  }

  get crosshairVisible(): boolean {
    return this.settings.crosshair;
  }

  /** Muestra u oculta la mira y guarda la preferencia (requisito 8.4). */
  setCrosshairVisible(visible: boolean): void {
    this.settings = { ...this.settings, crosshair: visible };
    saveSettings(this.settings);
    this.applyCrosshair();
  }

  toggleCrosshair(): void {
    this.setCrosshairVisible(!this.settings.crosshair);
  }

  /** Reacciona a los eventos: avisos de compra, golpes recibidos y cartel de oleada. */
  showEvents(events: readonly DomainEvent[]): void {
    const now = performance.now();
    for (const event of events) {
      switch (event.type) {
        case 'wave_start':
          this.bannerText.set(`OLEADA ${String(event.wave)}`);
          this.banner.classList.remove('fallen');
          this.bannerUntil = now + BANNER_MS;
          break;
        case 'zombie_attack':
          if (event.playerId === this.localPlayerId) {
            this.hurtUntil = now + HURT_MS;
          }
          break;
        case 'purchase_result':
          if (event.playerId !== this.localPlayerId) {
            break;
          }
          if (event.success) {
            this.say(this.successText(event), 'ok', now);
          } else {
            const missing = event.cost === null ? null : event.cost - this.lastPoints;
            this.say(purchaseFailureText(event.reason, missing), 'error', now);
          }
          break;
        default:
          break;
      }
    }
  }

  /** Actualiza todos los elementos con el estado actual. Se llama una vez por frame. */
  update(snapshot: Snapshot): void {
    const now = performance.now();
    const me = snapshot.players.find((p) => p.id === this.localPlayerId);
    if (!me) {
      return;
    }
    this.lastPoints = me.points;

    this.updateWave(snapshot);
    this.points.set(String(me.points));
    this.updateHealth(me);
    this.updateWeapons(me);
    this.updatePrompt(snapshot, me);
    this.updateFallen(me, now);

    this.vignette.classList.toggle('hurt', now < this.hurtUntil);
    if (this.wasAlive) {
      this.banner.classList.toggle('visible', now < this.bannerUntil);
    }
    if (now >= this.messageUntil) {
      this.message.classList.add('hidden');
    }
  }

  private applyCrosshair(): void {
    this.crosshair.classList.toggle('hidden', !this.settings.crosshair);
  }

  private say(text: string, kind: 'ok' | 'error', now: number): void {
    this.messageText.set(text);
    this.message.className = `hud-message ${kind}`;
    this.messageUntil = now + MESSAGE_MS;
  }

  private successText(event: Extract<DomainEvent, { type: 'purchase_result'; success: true }>): string {
    const { item } = event;
    switch (item.kind) {
      case 'barrier':
        return 'Zona abierta';
      case 'weapon':
        return item.replaced
          ? `Compraste ${WEAPON_NAMES[item.weaponKind]} (sustituye a ${WEAPON_NAMES[item.replaced]})`
          : `Compraste ${WEAPON_NAMES[item.weaponKind]}`;
      case 'ammo':
        return `Munición de ${WEAPON_NAMES[item.weaponKind]} al máximo`;
    }
  }

  private updateWave(snapshot: Snapshot): void {
    const { wave } = snapshot;
    const seconds = String(Math.ceil(wave.secondsUntilNext));
    this.waveNumber.set(wave.number === 0 ? 'PREPÁRATE' : `OLEADA ${String(wave.number)}`);
    if (wave.phase === 'in_progress') {
      this.waveInfo.set(`Quedan ${String(wave.zombiesRemaining)}`);
    } else if (wave.number === 0) {
      this.waveInfo.set(`La primera oleada llega en ${seconds} s`);
    } else {
      this.waveInfo.set(`Siguiente oleada en ${seconds} s`);
    }
  }

  private updateHealth(me: PlayerSnapshot): void {
    const fraction = me.maxHealth > 0 ? Math.min(1, Math.max(0, me.health / me.maxHealth)) : 0;
    const width = `${String(Math.round(fraction * 100))}%`;
    if (width !== this.lastHealthWidth) {
      this.lastHealthWidth = width;
      this.healthFill.style.width = width;
    }
    this.healthValue.set(String(Math.ceil(me.health)));
    this.health.classList.toggle('low', fraction <= LOW_HEALTH_FRACTION);
  }

  private updateWeapons(me: PlayerSnapshot): void {
    for (const [i, slot] of this.slots.entries()) {
      const weapon = me.weapons[i];
      slot.classList.toggle('hidden', weapon === undefined);
      slot.classList.toggle('active', weapon !== undefined && weapon.id === me.activeWeaponId);
      this.slotText[i]?.set(weapon ? `${String(i + 1)} ${WEAPON_NAMES[weapon.kind]}` : '');
    }

    const active = me.weapons.find((w) => w.id === me.activeWeaponId);
    if (!active) {
      this.ammoMagazine.set('');
      this.ammoReserve.set('');
      this.reload.set('');
      return;
    }
    this.ammoMagazine.set(String(active.ammoInMagazine));
    this.ammoReserve.set(` / ${String(active.ammoReserve)}`);
    this.reload.set(active.reloading ? 'RECARGANDO' : '');
    const magazine = BALANCE.weapons[active.kind].magazineSize;
    this.ammo.classList.toggle('low', active.ammoInMagazine <= magazine * LOW_AMMO_FRACTION);
  }

  private updatePrompt(snapshot: Snapshot, me: PlayerSnapshot): void {
    const nearby = me.alive ? findNearbyPurchase(snapshot, me) : null;
    this.prompt.classList.toggle('hidden', nearby === null);
    if (!nearby) {
      return;
    }
    const replaces = nearby.offer.kind === 'weapon' && nearby.offer.replaces;
    this.promptText.set(offerText(nearby.offer, replaces));
    this.prompt.classList.toggle('poor', me.points < nearby.offer.cost);
  }

  /** Mientras el jugador está caído muestra un cartel fijo. Las pantallas de resultados lo sustituirán. */
  private updateFallen(me: PlayerSnapshot, now: number): void {
    if (!me.alive && this.wasAlive) {
      this.bannerText.set('HAS CAÍDO');
      this.banner.classList.add('fallen', 'visible');
      this.hurtUntil = now + HURT_MS;
    }
    this.wasAlive = me.alive;
  }
}
