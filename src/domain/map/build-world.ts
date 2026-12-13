import { buildNavGrid } from '../ai/nav-grid';
import { BALANCE, type Balance } from '../config/balance';
import type { Barrier, EntityId, WallBuy, World, Zone } from '../world/types';
import { addPlayer, allocateEntityId, createWorld, findPlayer, replacePlayer } from '../world/world';
import type { MapDefinition } from './map-types';

/**
 * Crea un `World` con el mapa cargado: zonas, barreras, wall-buys, paredes y grid de navegación.
 * Los IDs se reparten en orden (zonas, barreras, wall-buys), así que el resultado es determinista.
 * No añade jugadores: `addPlayer` los pone en `map.playerSpawn`.
 */
export function createWorldFromMap(map: MapDefinition, seed: number, balance: Balance = BALANCE): World {
  let world = createWorld(seed, balance);

  const zoneIds: EntityId[] = [];
  const zones: Zone[] = [];
  for (const def of map.zones) {
    const allocated = allocateEntityId(world);
    world = allocated.world;
    zoneIds.push(allocated.id);
    zones.push({ id: allocated.id, name: def.name, open: def.startsOpen, spawnPoints: def.spawnPoints });
  }

  const zoneId = (index: number): EntityId => {
    const id = zoneIds[index];
    if (id === undefined) {
      throw new Error(`El mapa "${map.name}" usa la zona ${String(index)}, que no existe`);
    }
    return id;
  };

  const barriers: Barrier[] = [];
  for (const [i, def] of map.barriers.entries()) {
    const allocated = allocateEntityId(world);
    world = allocated.world;
    const cost = balance.prices.barriers[i];
    if (cost === undefined) {
      throw new Error(`Falta el precio de la barrera ${String(i)} en balance.prices.barriers`);
    }
    barriers.push({
      id: allocated.id,
      zoneAId: zoneId(def.zoneA),
      zoneBId: zoneId(def.zoneB),
      cost,
      open: false,
      bounds: def.bounds,
    });
  }

  const wallBuys: WallBuy[] = [];
  for (const def of map.wallBuys) {
    const allocated = allocateEntityId(world);
    world = allocated.world;
    wallBuys.push({
      id: allocated.id,
      weaponKind: def.weaponKind,
      zoneId: zoneId(def.zone),
      position: def.position,
    });
  }

  const walls = map.solids.map((s) => s.box);
  return {
    ...world,
    zones,
    barriers,
    wallBuys,
    walls,
    navGrid: buildNavGrid(walls, barriers, {
      bounds: map.bounds,
      cellSize: balance.ai.navCellSize,
      agent: balance.zombie.body,
    }),
  };
}

/** Añade un jugador en el punto de aparición del mapa, mirando hacia donde indica `playerSpawn`. */
export function spawnPlayer(
  world: World,
  map: MapDefinition,
  balance: Balance = BALANCE,
): { readonly world: World; readonly playerId: EntityId } {
  const added = addPlayer(world, map.playerSpawn.position, balance);
  const player = findPlayer(added.world, added.playerId);
  if (!player) {
    throw new Error('spawnPlayer: el jugador recién creado no existe');
  }
  return { world: replacePlayer(added.world, { ...player, yaw: map.playerSpawn.yaw }), playerId: added.playerId };
}
