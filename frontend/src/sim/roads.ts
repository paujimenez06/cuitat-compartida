// Task 037: the road network as traffic sees it — speed and capacity per street type, junctions,
// traffic lights and their cycle, and the delay a car takes at each junction. Pure functions, no DOM.
import type { Cell, GameState, Road, RoadType } from '../core/contracts';
import { cellKey } from './routes';

/** Speed in cells per game second and capacity (car volume per period) of each street type. Calibrated on the jury demo: in the morning rush a few streets fill up and avenues absorb traffic. */
export const ROAD_INFO: Readonly<Record<RoadType, { carSpeed: number; capacity: number }>> = {
  carrer: { carSpeed: 2.2, capacity: 90 },
  avinguda: { carSpeed: 3.6, capacity: 240 },
  vianants: { carSpeed: 0, capacity: 0 },
};

/** Traffic light cycle in game seconds: north–south green, amber, east–west green, amber. */
export const LIGHT_CYCLE = { green: 5, amber: 1 } as const;
export const LIGHT_PERIOD = 2 * (LIGHT_CYCLE.green + LIGHT_CYCLE.amber);
export type LightColour = 'green' | 'amber' | 'red';
/** Axis of travel: "ns" (north–south) or "ew" (east–west). */
export type Axis = 'ns' | 'ew';

const OFFSETS: readonly Cell[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

/** Junctions: vehicle streets with 3 or 4 vehicle neighbours. */
export function junctionKeys(roads: readonly Road[]): Set<string> {
  const vehicles = new Set(roads.filter(road => road.type !== 'vianants').map(road => cellKey(road.cell)));
  const result = new Set<string>();
  for (const road of roads) {
    if (road.type === 'vianants') continue;
    const arms = OFFSETS.filter(offset => vehicles.has(cellKey({ x: road.cell.x + offset.x, y: road.cell.y + offset.y }))).length;
    if (arms >= 3) result.add(cellKey(road.cell));
  }
  return result;
}

/** Junction cells that have a traffic light (catalog item "semafor"). */
export function lightKeys(state: Pick<GameState, 'items'>): Set<string> {
  return new Set(state.items.filter(item => item.itemId.startsWith('semafor')).map(item => cellKey(item.cell)));
}

/** Small stable offset per junction so neighbouring lights are not all in step. */
const lightOffset = (cell: Cell): number => ((cell.x * 3 + cell.y * 5) % 4) * (LIGHT_PERIOD / 4);

/** Colour shown to traffic moving along `axis` at a light, at game time `gameSeconds`. */
export function lightColour(cell: Cell, axis: Axis, gameSeconds: number): LightColour {
  const t = (((gameSeconds + lightOffset(cell)) % LIGHT_PERIOD) + LIGHT_PERIOD) % LIGHT_PERIOD;
  const half = LIGHT_CYCLE.green + LIGHT_CYCLE.amber;
  const mine = axis === 'ns' ? t : (t + half) % LIGHT_PERIOD; // east–west runs half a cycle later
  return mine < LIGHT_CYCLE.green ? 'green' : mine < half ? 'amber' : 'red';
}

/**
 * Average seconds a car loses crossing a junction, given how full its streets are (`load` = volume/capacity):
 * without a light it yields, which gets much worse as traffic grows; with a light it waits about a quarter of
 * the cycle, almost regardless of traffic. So lights cost time on quiet streets and save it on busy ones.
 */
export function junctionDelay(hasLight: boolean, load: number): number {
  const v = Math.max(0, load);
  return hasLight ? LIGHT_PERIOD / 4 + 0.4 * v : 0.5 + 3.2 * v * v;
}

/** BPR travel-time factor: free flow up to about the capacity, then quickly slower. */
export const congestionFactor = (load: number): number => 1 + 0.15 * Math.max(0, load) ** 4;

/** Task 037: the most jammed street cells (load above `threshold`), worst first, at most `limit`. */
export function jamCells(grid: { width: number; congestion: Float32Array }, roads: readonly Road[], threshold = 1, limit = 8): Array<{ cell: Cell; load: number }> {
  return roads.filter(road => road.type !== 'vianants')
    .map(road => ({ cell: road.cell, load: grid.congestion[road.cell.y * grid.width + road.cell.x] ?? 0 }))
    .filter(entry => entry.load > threshold)
    .sort((a, b) => b.load - a.load || a.cell.y - b.cell.y || a.cell.x - b.cell.x)
    .slice(0, limit);
}
