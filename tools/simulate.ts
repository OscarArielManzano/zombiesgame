/**
 * Verificación manual de la fase 1 (tarea 1.13): simula una partida sin render y muestra en
 * consola los eventos. No son pruebas automatizadas: no hay aserciones, se revisa a ojo.
 *
 * Uso:  npm run simulate                 60 s de tiempo simulado, semilla 42
 *       npm run simulate -- 120 7        120 s, semilla 7
 *
 * El mapa es una arena provisional de 20x20 con dos zonas y una barrera. El laboratorio real se
 * define en la fase 2 (src/domain/map).
 */
import { buildNavGrid } from '../src/domain/ai/nav-grid';
import type { Clock } from '../src/application/ports/clock';
import type { Command } from '../src/application/commands/commands';
import { GameSession, TICK_DT } from '../src/application/session/game-session';
import type { Snapshot } from '../src/application/snapshot';
import { BALANCE } from '../src/domain/config/balance';
import type { DomainEvent } from '../src/domain/events';
import type { Aabb, World } from '../src/domain/world/types';
import { addPlayer, createWorld } from '../src/domain/world/world';

/** Solo se usa `argv`. Se declara aquí para no añadir `@types/node` al proyecto del navegador. */
declare const process: { readonly argv: readonly string[] };

/** Reloj manual: el tiempo solo avanza cuando el script lo pide, así la simulación es repetible. */
class ManualClock implements Clock {
  private seconds = 0;
  now(): number {
    return this.seconds;
  }
  advance(delta: number): void {
    this.seconds += delta;
  }
}

const box = (x0: number, z0: number, x1: number, z1: number): Aabb => ({
  min: { x: x0, y: 0, z: z0 },
  max: { x: x1, y: 3, z: z1 },
});

/** Arena de 20x20 partida en z = 0. Zona 1 (z > 0) abierta, zona 2 (z < 0) tras una barrera. */
function buildArena(seed: number): { world: World; playerId: number } {
  const base = createWorld(seed);
  const walls = [
    box(-10.5, -10.5, 10.5, -10),
    box(-10.5, 10, 10.5, 10.5),
    box(-10.5, -10, -10, 10),
    box(10, -10, 10.5, 10),
    box(-10, -0.25, -1, 0.25),
    box(1, -0.25, 10, 0.25),
  ];
  const barriers = [
    { id: 3, zoneAId: 1, zoneBId: 2, cost: BALANCE.prices.barriers[0] ?? 750, open: false, bounds: box(-1, -0.25, 1, 0.25) },
  ];
  const world: World = {
    ...base,
    nextEntityId: 10,
    walls,
    barriers,
    zones: [
      { id: 1, name: 'Recepción', open: true, spawnPoints: [{ x: 8, y: 0, z: 8 }, { x: -8, y: 0, z: 8 }] },
      { id: 2, name: 'Experimentos', open: false, spawnPoints: [{ x: 0, y: 0, z: -8 }] },
    ],
    wallBuys: [{ id: 4, weaponKind: 'shotgun', zoneId: 1, position: { x: 3, y: 0, z: 5 } }],
    navGrid: buildNavGrid(walls, barriers, {
      bounds: box(-10, -10, 10, 10),
      cellSize: BALANCE.ai.navCellSize,
      agent: BALANCE.zombie.body,
    }),
  };
  const added = addPlayer(world, { x: 0, y: 0, z: 5 });
  return { world: added.world, playerId: added.playerId };
}

/** Jugador automático: dispara a la cabeza del zombie más cercano. Solo lee el snapshot. */
function botCommand(snapshot: Snapshot, playerId: number): Command | null {
  const me = snapshot.players.find((p) => p.id === playerId);
  if (!me?.alive || me.activeWeaponId === null) {
    return null;
  }
  let target: Snapshot['zombies'][number] | undefined;
  let best = Infinity;
  for (const z of snapshot.zombies) {
    const d = Math.hypot(z.position.x - me.position.x, z.position.z - me.position.z);
    if (d < best) {
      best = d;
      target = z;
    }
  }
  if (!target) {
    return null;
  }
  return {
    type: 'fire',
    playerId,
    weaponId: me.activeWeaponId,
    dirX: target.position.x - me.position.x,
    dirY: target.position.y + 1.65 - (me.position.y + BALANCE.player.eyeHeight),
    dirZ: target.position.z - me.position.z,
  };
}

function stamp(tick: number): string {
  return `[${(tick * TICK_DT).toFixed(2).padStart(7)}s]`;
}

function main(): void {
  const seconds = Number(process.argv[2] ?? 60);
  const seed = Number(process.argv[3] ?? 42);
  if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(seed)) {
    throw new Error('Uso: npm run simulate -- [segundos] [semilla]');
  }

  const { world, playerId } = buildArena(seed);
  const clock = new ManualClock();
  const session = new GameSession(world, clock);

  const totals = { shots: 0, hits: 0, kills: 0, headshots: 0, reloads: 0, attacks: 0 };
  let waveKills = 0;

  session.subscribe((snapshot, events: readonly DomainEvent[]) => {
    for (const e of events) {
      switch (e.type) {
        case 'wave_start':
          waveKills = 0;
          console.log(`${stamp(snapshot.tick)} OLEADA ${String(e.wave)} empieza  (${String(snapshot.wave.zombiesRemaining)} zombies)`);
          break;
        case 'wave_end':
          console.log(`${stamp(snapshot.tick)} OLEADA ${String(e.wave)} termina  (${String(waveKills)} muertes, pausa de ${String(BALANCE.waves.pauseBetweenWaves)} s)`);
          break;
        case 'player_down':
          console.log(`${stamp(snapshot.tick)} jugador ${String(e.playerId)} cae`);
          break;
        case 'game_over':
          console.log(`${stamp(snapshot.tick)} FIN DE PARTIDA en la oleada ${String(e.wave)}`);
          break;
        case 'purchase_result':
          console.log(`${stamp(snapshot.tick)} compra: ${JSON.stringify(e)}`);
          break;
        case 'shot':
          totals.shots += 1;
          break;
        case 'hit':
          totals.hits += 1;
          break;
        case 'kill':
          totals.kills += 1;
          waveKills += 1;
          if (e.headshot) {
            totals.headshots += 1;
          }
          break;
        case 'reload_start':
          totals.reloads += 1;
          break;
        case 'zombie_attack':
          totals.attacks += 1;
          break;
        case 'weapon_switched':
          break;
      }
    }
  });

  console.log(`Simulando ${String(seconds)} s con la semilla ${String(seed)} (60 ticks/s, sin render).`);
  const started = performance.now();
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) {
    const command = botCommand(session.snapshot, playerId);
    if (command) {
      session.submit(command);
    }
    clock.advance(TICK_DT);
    session.update();
  }
  const elapsedMs = performance.now() - started;

  const final = session.snapshot;
  const me = final.players.find((p) => p.id === playerId);
  console.log('\nResumen');
  console.log(`  ticks simulados:   ${String(final.tick)} (${(final.tick * TICK_DT).toFixed(2)} s)`);
  console.log(`  oleada final:      ${String(final.wave.number)} (${final.wave.phase}), quedan ${String(final.wave.zombiesRemaining)} zombies`);
  console.log(`  disparos:          ${String(totals.shots)}  impactos: ${String(totals.hits)}  recargas: ${String(totals.reloads)}`);
  console.log(`  muertes:           ${String(totals.kills)}  (a la cabeza: ${String(totals.headshots)})`);
  console.log(`  ataques recibidos: ${String(totals.attacks)}`);
  console.log(`  jugador:           vida ${me ? me.health.toFixed(0) : '?'}/${me ? String(me.maxHealth) : '?'}, ${me ? String(me.points) : '?'} puntos`);
  console.log(`  tiempo real:       ${elapsedMs.toFixed(0)} ms (${(elapsedMs / Math.max(1, final.tick)).toFixed(3)} ms por tick, incluye el bot y los snapshots)`);
}

main();
