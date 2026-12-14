import type { Vec3 } from '../../domain/world/types';

/**
 * Geometría de cajas con UV a escala del mundo, sin depender del motor gráfico. La caja de
 * PlayCanvas estira la textura entera por cada cara, así que una pared de 12 m y una de 2 m
 * mostrarían baldosas de tamaños distintos. Aquí las UV se calculan con las coordenadas del mundo:
 * una repetición de la textura cubre `tileMeters` metros en todas las cajas, y las juntas de dos
 * cajas contiguas quedan alineadas.
 */

/** Una cara: su normal, el eje del mundo que recorre U, y el que recorre V. */
type Triple = [number, number, number];

interface FaceSpec {
  readonly normal: Readonly<Triple>;
  /** Eje de la tangente (dirección en la que crece U). */
  readonly uAxis: 0 | 1 | 2;
  /** Eje en el que crece V. */
  readonly vAxis: 0 | 1 | 2;
}

const FACES: readonly FaceSpec[] = [
  { normal: [1, 0, 0], uAxis: 2, vAxis: 1 },
  { normal: [-1, 0, 0], uAxis: 2, vAxis: 1 },
  { normal: [0, 1, 0], uAxis: 0, vAxis: 2 },
  { normal: [0, -1, 0], uAxis: 0, vAxis: 2 },
  { normal: [0, 0, 1], uAxis: 0, vAxis: 1 },
  { normal: [0, 0, -1], uAxis: 0, vAxis: 1 },
];

/** Datos de una malla de caja. Se separan de la creación de la malla para poder probarlos sin motor. */
export interface BoxGeometryData {
  readonly positions: number[];
  readonly normals: number[];
  readonly uvs: number[];
  readonly tangents: number[];
  readonly indices: number[];
}

/**
 * Geometría de una caja centrada en `center`, con vértices relativos al centro. Las UV usan las
 * coordenadas absolutas del mundo divididas por `tileMeters`, con V hacia arriba en las paredes.
 * Con `unitUv` cada cara va de 0 a 1, para decorados como una salpicadura.
 */
export function buildBoxGeometry(center: Vec3, size: Vec3, tileMeters: number, unitUv = false): BoxGeometryData {
  const half: Triple = [size.x / 2, size.y / 2, size.z / 2];
  const origin: Triple = [center.x, center.y, center.z];
  const data: BoxGeometryData = { positions: [], normals: [], uvs: [], tangents: [], indices: [] };

  for (const face of FACES) {
    const axis = face.normal.findIndex((n) => n !== 0) as 0 | 1 | 2;
    const sign = face.normal[axis];
    const base = data.positions.length / 3;

    // Esquinas en el orden (u-, v-), (u+, v-), (u+, v+), (u-, v+).
    const corners: readonly (readonly [number, number])[] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [cu, cv] of corners) {
      const local: Triple = [0, 0, 0];
      local[axis] = sign * half[axis];
      local[face.uAxis] = cu * half[face.uAxis];
      local[face.vAxis] = cv * half[face.vAxis];
      data.positions.push(local[0], local[1], local[2]);
      data.normals.push(face.normal[0], face.normal[1], face.normal[2]);

      if (unitUv) {
        data.uvs.push((cu + 1) / 2, (cv + 1) / 2);
      } else {
        data.uvs.push(
          (origin[face.uAxis] + local[face.uAxis]) / tileMeters,
          (origin[face.vAxis] + local[face.vAxis]) / tileMeters,
        );
      }
    }

    // Tangente: hacia donde crece U. El signo w hace que la bitangente (n x t) * w apunte hacia V.
    const tangent: Triple = [0, 0, 0];
    tangent[face.uAxis] = 1;
    const vDir: Triple = [0, 0, 0];
    vDir[face.vAxis] = 1;
    const n = face.normal;
    const cross: Triple = [
      n[1] * tangent[2] - n[2] * tangent[1],
      n[2] * tangent[0] - n[0] * tangent[2],
      n[0] * tangent[1] - n[1] * tangent[0],
    ];
    const handed = cross[0] * vDir[0] + cross[1] * vDir[1] + cross[2] * vDir[2];
    const w = handed >= 0 ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      data.tangents.push(tangent[0], tangent[1], tangent[2], w);
    }

    // Los triángulos deben mirar hacia fuera. El orden depende de si (u, v, normal) es diestro.
    if (handed >= 0) {
      data.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      data.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  return data;
}

/**
 * Cuadrilátero plano con las esquinas relativas a su centro. `right` es hacia donde crece U y `up`
 * hacia donde crece V. Mira hacia `right x up`, que es la cara por la que se ve el texto sin
 * espejo. Para una pared con normal (nx, 0, nz): `right = (nz, 0, -nx)` y `up = (0, 1, 0)`.
 */
export function buildQuadGeometry(right: Readonly<Triple>, up: Readonly<Triple>, width: number, height: number): BoxGeometryData {
  const normal: Triple = [
    right[1] * up[2] - right[2] * up[1],
    right[2] * up[0] - right[0] * up[2],
    right[0] * up[1] - right[1] * up[0],
  ];
  const corners: readonly (readonly [number, number])[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const data: BoxGeometryData = { positions: [], normals: [], uvs: [], tangents: [], indices: [0, 1, 2, 0, 2, 3] };
  for (const [cu, cv] of corners) {
    data.positions.push(
      right[0] * cu * (width / 2) + up[0] * cv * (height / 2),
      right[1] * cu * (width / 2) + up[1] * cv * (height / 2),
      right[2] * cu * (width / 2) + up[2] * cv * (height / 2),
    );
    data.normals.push(normal[0], normal[1], normal[2]);
    // Las texturas de canvas tienen la fila 0 arriba, así que V se invierte para que el texto salga derecho.
    data.uvs.push((cu + 1) / 2, 1 - (cv + 1) / 2);
    data.tangents.push(right[0], right[1], right[2], 1);
  }
  return data;
}
