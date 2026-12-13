import { BALANCE, type Balance } from '../config/balance';
import type { DomainEvent, StepResult } from '../events';
import { distanceXZ } from '../math/vec3';
import { moveBody, solidBoxes } from '../movement/movement';
import { damagePlayer } from '../world/health';
import type { Player, Vec3, World, Zombie } from '../world/types';
import { findPath } from './astar';
import { separateZombies } from './separation';
import { cellCenter, cellIndexAt, passableCells } from './nav-grid';

/** Distancia a la que un zombie da por alcanzada una celda del camino, en fracción de celda. */
const WAYPOINT_REACHED = 0.35;

function nearestPlayer(position: Vec3, players: readonly Player[]): Player | null {
  let best: Player | null = null;
  let bestDistance = Infinity;
  for (const p of players) {
    if (!p.alive) {
      continue;
    }
    const d = distanceXZ(position, p.position);
    if (d < bestDistance) {
      best = p;
      bestDistance = d;
    }
  }
  return best;
}

function yawTowards(from: Vec3, to: Vec3, fallback: number): number {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  return dx === 0 && dz === 0 ? fallback : Math.atan2(-dx, -dz);
}

/**
 * Avanza a los zombies (requisitos 7.1, 7.2 y 7.3): cada uno persigue al jugador vivo más cercano
 * por el grid de navegación y ataca cuerpo a cuerpo cuando está en alcance, con cooldown.
 * Las barreras cerradas bloquean tanto el camino como el movimiento, y los zombies no se
 * solapan entre sí (requisito 7.4).
 */
export function updateZombies(world: World, dt: number, balance: Balance = BALANCE): StepResult {
  if (world.zombies.length === 0) {
    return { world, events: [] };
  }
  const events: DomainEvent[] = [];
  const players = new Map(world.players.map((p) => [p.id, p]));
  const solids = solidBoxes(world);
  const grid = world.navGrid;
  const passable = grid ? passableCells(world, grid) : null;
  const { attackRange, attackDamage, attackCooldown } = balance.zombie;

  const zombies = world.zombies.map((zombie): Zombie => {
    const cooldown = Math.max(0, zombie.attackCooldown - dt);
    const target = nearestPlayer(zombie.position, [...players.values()]);
    if (!target) {
      return { ...zombie, attackCooldown: cooldown, targetPlayerId: null, path: [] };
    }

    const yawToTarget = yawTowards(zombie.position, target.position, zombie.yaw);
    if (distanceXZ(zombie.position, target.position) <= attackRange) {
      if (cooldown > 0) {
        return { ...zombie, yaw: yawToTarget, attackCooldown: cooldown, targetPlayerId: target.id };
      }
      const result = damagePlayer(target, attackDamage);
      players.set(target.id, result.player);
      events.push({ type: 'zombie_attack', zombieId: zombie.id, playerId: target.id, damage: attackDamage });
      if (result.downed) {
        events.push({ type: 'player_down', playerId: target.id });
      }
      return { ...zombie, yaw: yawToTarget, attackCooldown: attackCooldown, targetPlayerId: target.id };
    }

    let path = zombie.path;
    let repathCooldown = zombie.repathCooldown - dt;
    if (grid && passable && (repathCooldown <= 0 || path.length === 0 || target.id !== zombie.targetPlayerId)) {
      const start = cellIndexAt(grid, zombie.position);
      const goal = cellIndexAt(grid, target.position);
      path = findPath(grid, start, goal, passable) ?? [];
      repathCooldown = balance.ai.repathInterval;
    }

    // Sin camino (sin grid, misma celda o destino inalcanzable) va en línea recta: las paredes y
    // las barreras cerradas lo detienen igualmente.
    let waypoint: Vec3 = target.position;
    if (grid) {
      while (path.length > 1) {
        const center = cellCenter(grid, path[0] ?? 0);
        if (distanceXZ(zombie.position, center) >= grid.cellSize * WAYPOINT_REACHED) {
          waypoint = center;
          break;
        }
        path = path.slice(1);
      }
    }
    const headingToTarget = waypoint === target.position;

    const dx = waypoint.x - zombie.position.x;
    const dz = waypoint.z - zombie.position.z;
    const distance = Math.hypot(dx, dz);
    const stopDistance = headingToTarget ? attackRange * 0.5 : 0;
    const step = Math.min(zombie.speed * dt, Math.max(0, distance - stopDistance));
    const position =
      distance > 0 && step > 0
        ? moveBody(zombie.position, { x: (dx / distance) * step, y: 0, z: (dz / distance) * step }, balance.zombie.body, solids)
        : zombie.position;

    return {
      ...zombie,
      position,
      yaw: yawTowards(zombie.position, waypoint, zombie.yaw),
      attackCooldown: cooldown,
      targetPlayerId: target.id,
      path,
      repathCooldown,
    };
  });

  return {
    world: {
      ...world,
      zombies: separateZombies(zombies, solids, balance.zombie.body),
      players: world.players.map((p) => players.get(p.id) ?? p),
    },
    events,
  };
}
