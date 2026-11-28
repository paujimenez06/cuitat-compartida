// Task 037: car routes by travel time (street speed, congestion and junction delays), not by number of cells.
import type { Cell } from '../core/contracts';
import { cellKey, type RoadNetwork } from './routes';

export interface WeightedRoute { route: Cell[]; seconds: number }

/** Dijkstra over road cells; `cost[i]` = game seconds to drive through cell i. Trees are cached per start. */
export class CarRouter {
  private readonly trees = new Map<number, { dist: Float64Array; parent: Int32Array }>();
  constructor(private readonly network: RoadNetwork, private readonly cost: Float64Array) {}

  route(from: Cell, to: Cell): WeightedRoute | null {
    const { indices, nodes } = this.network.graph();
    const ends = this.network.entrances(to, 'car').map(cell => indices.get(cellKey(cell))!).filter(index => index !== undefined);
    let best: { start: number; end: number; seconds: number } | null = null;
    for (const cell of this.network.entrances(from, 'car')) {
      const start = indices.get(cellKey(cell));
      if (start === undefined) continue;
      const tree = this.tree(start);
      for (const end of ends) {
        const seconds = tree.dist[end];
        if (Number.isFinite(seconds) && (!best || seconds < best.seconds)) best = { start, end, seconds };
      }
    }
    if (!best) return null;
    const { parent } = this.tree(best.start);
    const route: Cell[] = [];
    for (let cursor = best.end; cursor !== -1; cursor = parent[cursor]) route.push({ ...nodes[cursor].cell });
    route.reverse();
    return { route, seconds: best.seconds };
  }

  private tree(start: number): { dist: Float64Array; parent: Int32Array } {
    const cached = this.trees.get(start);
    if (cached) return cached;
    const { nodes, neighbours } = this.network.graph();
    const n = nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const parent = new Int32Array(n).fill(-1);
    // Binary heap of node indices keyed by dist.
    const heap = new Int32Array(n * 4 + 4); let size = 0;
    const push = (node: number) => {
      let i = size++; heap[i] = node;
      while (i > 0) { const p = (i - 1) >> 1; if (dist[heap[p]] <= dist[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = (): number => {
      const top = heap[0]; heap[0] = heap[--size]; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < size && dist[heap[l]] < dist[heap[m]]) m = l;
        if (r < size && dist[heap[r]] < dist[heap[m]]) m = r;
        if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      }
      return top;
    };
    dist[start] = this.cost[start]; push(start);
    while (size) {
      const current = pop();
      for (const next of neighbours[current]) {
        if (nodes[next].type === 'vianants') continue;
        const candidate = dist[current] + this.cost[next];
        if (candidate < dist[next]) { dist[next] = candidate; parent[next] = current; if (size < heap.length) push(next); }
      }
    }
    const tree = { dist, parent };
    this.trees.set(start, tree);
    return tree;
  }
}
