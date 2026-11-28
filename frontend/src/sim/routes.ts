import type { AgentKind, Cell, Road } from '../core/contracts';

export const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`;
export const distance = (a: Cell, b: Cell): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const offsets: readonly Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
export const permits = (road: Road, mode: AgentKind): boolean => mode === 'pedestrian' || mode === 'bike' || road.type !== 'vianants';

export class RoadNetwork {
  readonly roads = new Map<string, Road>();
  private signature = '';
  private readonly paths = new Map<string, Cell[] | null>();
  private readonly trees = new Map<string, Int32Array>();
  private nodes: Road[] = [];
  private indices = new Map<string, number>();
  private neighbours: number[][] = [];
  revision = 0;
  constructor(roads: readonly Road[]) { this.update(roads); }
  update(roads: readonly Road[]): boolean {
    const signature = roads.map(road => `${cellKey(road.cell)}:${road.type}:${+road.bikeLane}`).sort().join('|');
    if (signature === this.signature) return false;
    this.signature = signature;
    this.roads.clear(); this.paths.clear(); this.trees.clear();
    for (const road of roads) this.roads.set(cellKey(road.cell), { ...road, cell: { ...road.cell } });
    this.nodes = [...this.roads.values()];
    this.indices = new Map(this.nodes.map((road, index) => [cellKey(road.cell), index]));
    this.neighbours = this.nodes.map(road => offsets.flatMap(offset => {
      const index = this.indices.get(cellKey({ x: road.cell.x + offset.x, y: road.cell.y + offset.y }));
      return index === undefined ? [] : [index];
    }));
    this.revision++;
    return true;
  }
  entrances(cell: Cell, mode: AgentKind): Cell[] {
    const onRoad = this.roads.get(cellKey(cell));
    if (onRoad) return permits(onRoad, mode) ? [onRoad.cell] : [];
    return offsets.map(offset => this.roads.get(cellKey({ x: cell.x + offset.x, y: cell.y + offset.y })))
      .filter((road): road is Road => !!road && permits(road, mode)).map(road => road.cell);
  }
  find(from: Cell, to: Cell, mode: AgentKind): Cell[] | null {
    const key = `${mode}:${cellKey(from)}>${cellKey(to)}`;
    if (this.paths.has(key)) return this.copy(this.paths.get(key)!);
    let best: Cell[] | null = null;
    const destinations = this.entrances(to, mode).map(cell => this.indices.get(cellKey(cell))!);
    const motor = mode === 'car' || mode === 'bus';
    for (const start of this.entrances(from, mode)) {
      const startIndex = this.indices.get(cellKey(start))!;
      const treeKey = `${motor ? 'motor' : 'active'}:${startIndex}`;
      let parents = this.trees.get(treeKey);
      if (!parents) {
        parents = new Int32Array(this.nodes.length).fill(-2);
        parents[startIndex] = -1;
        const queue = new Int32Array(this.nodes.length); queue[0] = startIndex;
        let length = 1;
        for (let cursor = 0; cursor < length; cursor++) {
          const current = queue[cursor];
          for (const next of this.neighbours[current]) {
            if (parents[next] !== -2 || (motor && this.nodes[next].type === 'vianants')) continue;
            parents[next] = current; queue[length++] = next;
          }
        }
        this.trees.set(treeKey, parents);
      }
      for (const end of destinations) {
        if (parents[end] === -2) continue;
        const path: Cell[] = [];
        for (let cursor = end; cursor !== -1; cursor = parents[cursor]) path.push(this.nodes[cursor].cell);
        path.reverse();
        if (!best || path.length < best.length) best = path;
      }
    }
    // Bound caches on long editing sessions; the graph itself remains reusable.
    if (this.paths.size >= 8192) this.paths.clear();
    if (this.trees.size >= 2048) this.trees.clear();
    this.paths.set(key, best);
    return this.copy(best);
  }
  /** Task 037: read-only graph for weighted routing (car routes by travel time). */
  graph(): { nodes: readonly Road[]; indices: ReadonlyMap<string, number>; neighbours: readonly (readonly number[])[] } {
    return { nodes: this.nodes, indices: this.indices, neighbours: this.neighbours };
  }
  private copy(path: Cell[] | null): Cell[] | null { return path?.map(cell => ({ ...cell })) ?? null; }
}
export const createRoadNetwork = (roads: readonly Road[]): RoadNetwork => new RoadNetwork(roads);
export const findPath = (network: RoadNetwork, from: Cell, to: Cell, mode: AgentKind): Cell[] | null => network.find(from, to, mode);
