import {
  BALANCE,
  type Balance,
  zombieCountForWave,
  zombieHealthForWave,
  zombieSpeedForWave,
} from '../config/balance';
import type { DomainEvent, StepResult } from '../events';
import { distanceXZ } from '../math/vec3';
import { nextInt } from '../rng';
import { allocateEntityId } from '../world/world';
import type { Vec3, WaveState, World, Zombie } from '../world/types';

/** Puntos de spawn de las zonas abiertas (requisito 3.3). */
export function openSpawnPoints(world: World): readonly Vec3[] {
  return world.zones.filter((z) => z.open).flatMap((z) => z.spawnPoints);
}

function startWave(world: World, balance: Balance): StepResult {
  const number = world.wave.number + 1;
  const wave: WaveState = {
    phase: 'in_progress',
    number,
    timer: 0,
    toSpawn: zombieCountForWave(number, balance),
    spawnCooldown: 0,
  };
  return { world: { ...world, wave }, events: [{ type: 'wave_start', wave: number }] };
}

function spawnZombie(world: World, balance: Balance): World {
  // Un punto ocupado por otro zombie no sirve: el nuevo esperaría a la siguiente comprobación.
  const clearance = balance.zombie.body.halfWidth * 2;
  const points = openSpawnPoints(world).filter((p) => !world.zombies.some((z) => distanceXZ(z.position, p) < clearance));
  if (points.length === 0) {
    return world;
  }
  const pick = nextInt(world.rngState, 0, points.length);
  const position = points[pick.value];
  if (!position) {
    return world;
  }
  const allocated = allocateEntityId({ ...world, rngState: pick.state });
  const health = zombieHealthForWave(world.wave.number, balance);
  const zombie: Zombie = {
    id: allocated.id,
    position,
    yaw: 0,
    health,
    maxHealth: health,
    speed: zombieSpeedForWave(world.wave.number, balance),
    attackCooldown: 0,
    targetPlayerId: null,
    path: [],
    repathCooldown: 0,
  };
  return {
    ...allocated.world,
    zombies: [...allocated.world.zombies, zombie],
    wave: {
      ...allocated.world.wave,
      toSpawn: allocated.world.wave.toSpawn - 1,
      spawnCooldown: balance.waves.spawnInterval,
    },
  };
}

/**
 * Avanza la máquina de estados de oleadas (requisitos 3.1 y 3.4):
 * `waiting` o `pause` cuentan hacia atrás y empiezan la oleada siguiente.
 * `in_progress` hace aparecer zombies de uno en uno y termina cuando no queda ninguno.
 */
export function updateWaves(world: World, dt: number, balance: Balance = BALANCE): StepResult {
  if (world.gameOver) {
    return { world, events: [] };
  }
  const wave = world.wave;

  if (wave.phase === 'waiting' || wave.phase === 'pause') {
    const timer = wave.timer - dt;
    if (timer > 0) {
      return { world: { ...world, wave: { ...wave, timer } }, events: [] };
    }
    return startWave(world, balance);
  }

  const spawnCooldown = Math.max(0, wave.spawnCooldown - dt);
  let next: World = { ...world, wave: { ...wave, spawnCooldown } };
  if (wave.toSpawn > 0 && spawnCooldown === 0 && next.zombies.length < balance.waves.maxAliveZombies) {
    next = spawnZombie(next, balance);
  }

  if (next.wave.toSpawn === 0 && next.zombies.length === 0) {
    const events: DomainEvent[] = [{ type: 'wave_end', wave: wave.number }];
    const paused: WaveState = { ...next.wave, phase: 'pause', timer: balance.waves.pauseBetweenWaves };
    return { world: { ...next, wave: paused }, events };
  }
  return { world: next, events: [] };
}
