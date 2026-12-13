import { BALANCE, type Balance } from '../config/balance';
import type { DomainEvent, StepResult } from '../events';
import { add, cross, normalize, rayAabb, scale } from '../math/vec3';
import { solidBoxes } from '../movement/movement';
import { nextFloat, type RngState } from '../rng';
import { findPlayer, findWeapon, replacePlayer, replaceWeapon } from '../world/world';
import type { Aabb, EntityId, Vec3, Weapon, World, Zombie } from '../world/types';
import { zombieHitboxes } from './hitboxes';

const UP: Vec3 = { x: 0, y: 1, z: 0 };
const SIDE: Vec3 = { x: 1, y: 0, z: 0 };

/**
 * Desvía `direction` (unitario) a un punto aleatorio dentro de un cono de semiángulo `spread`.
 * La distribución es uniforme sobre el disco del cono.
 */
export function spreadDirection(
  direction: Vec3,
  spread: number,
  rng: RngState,
): { readonly direction: Vec3; readonly rng: RngState } {
  if (spread <= 0) {
    return { direction, rng };
  }
  const r1 = nextFloat(rng);
  const r2 = nextFloat(r1.state);
  const angle = spread * Math.sqrt(r1.value);
  const phi = 2 * Math.PI * r2.value;
  const helper = Math.abs(direction.y) < 0.99 ? UP : SIDE;
  const u = normalize(cross(direction, helper)) ?? SIDE;
  const v = cross(u, direction);
  const offset = add(scale(u, Math.cos(phi)), scale(v, Math.sin(phi)));
  const result = add(scale(direction, Math.cos(angle)), scale(offset, Math.sin(angle)));
  return { direction: normalize(result) ?? direction, rng: r2.state };
}

interface PelletHit {
  readonly zombieId: EntityId;
  readonly headshot: boolean;
}

/** Resuelve un perdigón: el zombie más cercano delante de la primera pared, o null (requisito 6.4). */
function castPellet(
  origin: Vec3,
  direction: Vec3,
  range: number,
  zombies: readonly Zombie[],
  solids: readonly Aabb[],
  balance: Balance,
): PelletHit | null {
  let limit = range;
  for (const solid of solids) {
    const t = rayAabb(origin, direction, solid, limit);
    if (t !== null && t < limit) {
      limit = t;
    }
  }
  let best: PelletHit | null = null;
  let bestT = limit;
  for (const zombie of zombies) {
    const boxes = zombieHitboxes(zombie, balance);
    const tHead = rayAabb(origin, direction, boxes.head, bestT);
    const tBody = rayAabb(origin, direction, boxes.body, bestT);
    if (tHead !== null && (tBody === null || tHead <= tBody) && tHead <= bestT) {
      best = { zombieId: zombie.id, headshot: true };
      bestT = tHead;
    } else if (tBody !== null && tBody <= bestT) {
      best = { zombieId: zombie.id, headshot: false };
      bestT = tBody;
    }
  }
  return best;
}

/**
 * Cambia el arma activa por otra que lleve el jugador. Cambiar cancela la recarga del arma que se
 * guarda. Si el arma ya es la activa o no es del jugador, no hace nada.
 */
export function switchWeapon(world: World, playerId: EntityId, weaponId: EntityId): StepResult {
  const player = findPlayer(world, playerId);
  const target = findWeapon(world, weaponId);
  if (!player?.alive || target?.ownerId !== playerId || !player.weaponIds.includes(weaponId)) {
    return { world, events: [] };
  }
  if (player.activeWeaponId === weaponId) {
    return { world, events: [] };
  }
  let next = replacePlayer(world, { ...player, activeWeaponId: weaponId });
  const previous = player.activeWeaponId === null ? undefined : findWeapon(world, player.activeWeaponId);
  if (previous && previous.reloadRemaining > 0) {
    next = replaceWeapon(next, { ...previous, reloadRemaining: 0 });
  }
  return {
    world: next,
    events: [{ type: 'weapon_switched', playerId, weaponId, weaponKind: target.kind }],
  };
}

/** Empieza la recarga si hay munición en reserva y el cargador no está lleno. */
export function startReload(
  world: World,
  playerId: EntityId,
  weaponId: EntityId,
  balance: Balance = BALANCE,
): StepResult {
  const player = findPlayer(world, playerId);
  const weapon = findWeapon(world, weaponId);
  if (!player?.alive || weapon?.ownerId !== playerId) {
    return { world, events: [] };
  }
  const stats = balance.weapons[weapon.kind];
  if (weapon.reloadRemaining > 0 || weapon.ammoReserve === 0 || weapon.ammoInMagazine >= stats.magazineSize) {
    return { world, events: [] };
  }
  const reloading: Weapon = { ...weapon, reloadRemaining: stats.reloadTime };
  return {
    world: replaceWeapon(world, reloading),
    events: [{ type: 'reload_start', playerId, weaponId }],
  };
}

/**
 * Dispara el arma activa del jugador en `direction`. Cada perdigón se desvía dentro del cono de
 * dispersión y se resuelve con un raycast. El daño de todos los perdigones se suma por zombie.
 * Con el cargador vacío empieza la recarga en lugar de disparar.
 */
export function fireWeapon(
  world: World,
  playerId: EntityId,
  weaponId: EntityId,
  direction: Vec3,
  balance: Balance = BALANCE,
): StepResult {
  const player = findPlayer(world, playerId);
  const weapon = findWeapon(world, weaponId);
  const aim = normalize(direction);
  if (!player?.alive || weapon?.ownerId !== playerId || player.activeWeaponId !== weaponId || !aim) {
    return { world, events: [] };
  }
  if (weapon.fireCooldown > 0 || weapon.reloadRemaining > 0) {
    return { world, events: [] };
  }
  if (weapon.ammoInMagazine === 0) {
    return startReload(world, playerId, weaponId, balance);
  }

  const stats = balance.weapons[weapon.kind];
  const origin: Vec3 = { ...player.position, y: player.position.y + balance.player.eyeHeight };
  const solids = solidBoxes(world);

  let rng = world.rngState;
  const damageByZombie = new Map<EntityId, { damage: number; headshot: boolean }>();
  for (let i = 0; i < stats.pellets; i++) {
    const spread = spreadDirection(aim, stats.spread, rng);
    rng = spread.rng;
    const hit = castPellet(origin, spread.direction, stats.range, world.zombies, solids, balance);
    if (!hit) {
      continue;
    }
    const damage = stats.damage * (hit.headshot ? balance.combat.headshotMultiplier : 1);
    const entry = damageByZombie.get(hit.zombieId) ?? { damage: 0, headshot: false };
    damageByZombie.set(hit.zombieId, { damage: entry.damage + damage, headshot: entry.headshot || hit.headshot });
  }

  const events: DomainEvent[] = [{ type: 'shot', playerId, weaponId, weaponKind: weapon.kind }];
  let pointsEarned = 0;
  const zombies: Zombie[] = [];
  for (const zombie of world.zombies) {
    const hit = damageByZombie.get(zombie.id);
    if (!hit) {
      zombies.push(zombie);
      continue;
    }
    events.push({
      type: 'hit',
      playerId,
      zombieId: zombie.id,
      damage: hit.damage,
      headshot: hit.headshot,
      points: balance.points.perHit,
    });
    pointsEarned += balance.points.perHit;
    const health = zombie.health - hit.damage;
    if (health > 0) {
      zombies.push({ ...zombie, health });
      continue;
    }
    const killPoints = hit.headshot ? balance.points.perHeadshotKill : balance.points.perKill;
    pointsEarned += killPoints;
    events.push({ type: 'kill', playerId, zombieId: zombie.id, headshot: hit.headshot, points: killPoints });
  }

  const firedWeapon: Weapon = {
    ...weapon,
    ammoInMagazine: weapon.ammoInMagazine - 1,
    fireCooldown: 1 / stats.fireRate,
  };
  let next: World = { ...world, rngState: rng, zombies };
  next = replaceWeapon(next, firedWeapon);
  next = replacePlayer(next, { ...player, points: player.points + pointsEarned });
  return { world: next, events };
}

/** Avanza la cadencia y las recargas. Al terminar una recarga pasa munición de la reserva al cargador. */
export function updateWeapons(world: World, dt: number, balance: Balance = BALANCE): World {
  return {
    ...world,
    weapons: world.weapons.map((w) => {
      const fireCooldown = Math.max(0, w.fireCooldown - dt);
      if (w.reloadRemaining <= 0) {
        return fireCooldown === w.fireCooldown ? w : { ...w, fireCooldown };
      }
      const reloadRemaining = w.reloadRemaining - dt;
      if (reloadRemaining > 0) {
        return { ...w, fireCooldown, reloadRemaining };
      }
      const needed = balance.weapons[w.kind].magazineSize - w.ammoInMagazine;
      const loaded = Math.min(needed, w.ammoReserve);
      return {
        ...w,
        fireCooldown,
        reloadRemaining: 0,
        ammoInMagazine: w.ammoInMagazine + loaded,
        ammoReserve: w.ammoReserve - loaded,
      };
    }),
  };
}
