import type { BodySize } from '../config/balance';
import { moveBody } from '../movement/movement';
import type { Aabb, Vec3, Zombie } from '../world/types';

/** Ángulo áureo en radianes. Reparte direcciones de empuje distintas cuando dos zombies coinciden. */
const GOLDEN_ANGLE = 2.399963229728653;
const PASSES = 2;

/**
 * Separa a los zombies que se solapan (requisito 7.4). Cada zombie se trata como un círculo de
 * diámetro igual al ancho del cuerpo. Cada pareja solapada se empuja a partes iguales a lo largo
 * de la línea que las une, sin atravesar paredes ni barreras cerradas. Si dos zombies están en el
 * mismo punto, la dirección sale de su ID, así el resultado es determinista.
 */
export function separateZombies(
  zombies: readonly Zombie[],
  solids: readonly Aabb[],
  body: BodySize,
): readonly Zombie[] {
  if (zombies.length < 2) {
    return zombies;
  }
  const minDistance = body.halfWidth * 2;
  const positions: Vec3[] = zombies.map((z) => z.position);

  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < zombies.length; i++) {
      for (let j = i + 1; j < zombies.length; j++) {
        const a = positions[i];
        const b = positions[j];
        const zombieA = zombies[i];
        if (!a || !b || !zombieA) {
          continue;
        }
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= minDistance) {
          continue;
        }
        let nx: number;
        let nz: number;
        if (distance < 1e-6) {
          const angle = zombieA.id * GOLDEN_ANGLE;
          nx = Math.cos(angle);
          nz = Math.sin(angle);
        } else {
          nx = dx / distance;
          nz = dz / distance;
        }
        const push = (minDistance - distance) / 2;
        positions[i] = moveBody(a, { x: -nx * push, y: 0, z: -nz * push }, body, solids);
        positions[j] = moveBody(b, { x: nx * push, y: 0, z: nz * push }, body, solids);
      }
    }
  }

  return zombies.map((z, i) => {
    const position = positions[i];
    return position && position !== z.position ? { ...z, position } : z;
  });
}
