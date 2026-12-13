import type { NavGrid } from '../world/types';

const SQRT2 = Math.SQRT2;

/** Cola de prioridad mínima sobre índices de celda, ordenada por `score`. */
class MinHeap {
  private readonly items: number[] = [];
  private readonly score: Float64Array;

  constructor(score: Float64Array) {
    this.score = score;
  }

  get size(): number {
    return this.items.length;
  }

  private scoreAt(heapIndex: number): number {
    const item = this.items[heapIndex];
    return item === undefined ? Infinity : (this.score[item] ?? Infinity);
  }

  private swap(a: number, b: number): void {
    const items = this.items;
    const tmp = items[a];
    const other = items[b];
    if (tmp === undefined || other === undefined) {
      return;
    }
    items[a] = other;
    items[b] = tmp;
  }

  push(item: number): void {
    this.items.push(item);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.scoreAt(parent) <= this.scoreAt(i)) {
        break;
      }
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (top === undefined || last === undefined || items.length === 0) {
      return top;
    }
    items[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let smallest = i;
      if (l < items.length && this.scoreAt(l) < this.scoreAt(smallest)) {
        smallest = l;
      }
      if (r < items.length && this.scoreAt(r) < this.scoreAt(smallest)) {
        smallest = r;
      }
      if (smallest === i) {
        break;
      }
      this.swap(i, smallest);
      i = smallest;
    }
    return top;
  }
}

function octile(grid: NavGrid, a: number, b: number): number {
  const dx = Math.abs((a % grid.width) - (b % grid.width));
  const dz = Math.abs(Math.floor(a / grid.width) - Math.floor(b / grid.width));
  return Math.max(dx, dz) + (SQRT2 - 1) * Math.min(dx, dz);
}

const NEIGHBOURS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * A* en 8 direcciones sin cortar esquinas (requisito 7.1). La celda de inicio y la de destino se
 * aceptan aunque no sean transitables, porque el cuerpo puede rozar una pared.
 * Devuelve las celdas desde la siguiente al inicio hasta el destino, o null si no hay camino.
 */
export function findPath(
  grid: NavGrid,
  start: number,
  goal: number,
  passable: (index: number) => boolean,
): number[] | null {
  const total = grid.width * grid.depth;
  if (start < 0 || goal < 0 || start >= total || goal >= total) {
    return null;
  }
  if (start === goal) {
    return [];
  }

  const g = new Float64Array(total).fill(Infinity);
  const f = new Float64Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const open = new MinHeap(f);
  const canEnter = (i: number): boolean => i === goal || passable(i);

  g[start] = 0;
  f[start] = octile(grid, start, goal);
  open.push(start);

  for (let current = open.pop(); current !== undefined; current = open.pop()) {
    if (current === goal) {
      const path: number[] = [];
      for (let c = goal; c !== start && c >= 0; c = cameFrom[c] ?? -1) {
        path.push(c);
      }
      return path.reverse();
    }
    if (closed[current] === 1) {
      continue;
    }
    closed[current] = 1;

    const cx = current % grid.width;
    const cz = Math.floor(current / grid.width);
    const gCurrent = g[current] ?? Infinity;
    for (const [dx, dz] of NEIGHBOURS) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= grid.width || nz >= grid.depth) {
        continue;
      }
      const next = nz * grid.width + nx;
      if (closed[next] === 1 || !canEnter(next)) {
        continue;
      }
      const diagonal = dx !== 0 && dz !== 0;
      if (diagonal && (!passable(cz * grid.width + nx) || !passable(nz * grid.width + cx))) {
        continue;
      }
      const tentative = gCurrent + (diagonal ? SQRT2 : 1);
      if (tentative < (g[next] ?? Infinity)) {
        g[next] = tentative;
        f[next] = tentative + octile(grid, next, goal);
        cameFrom[next] = current;
        open.push(next);
      }
    }
  }
  return null;
}
