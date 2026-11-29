import { catalog } from '../config';
import { COLECTIVOS, type AgentKind, type BusLine, type Cell, type ColectivoId, type Franja, type GameState, type MapData } from '../core/contracts';
import { RESIDENT_SHARES } from '../engine/population';
import { usableBusLines } from './bus';
import { cellKey, createRoadNetwork, distance, findPath, type RoadNetwork } from './routes';
import { CarRouter } from './carRoutes';
import { ROAD_INFO, congestionFactor, junctionDelay, junctionKeys, lightKeys } from './roads';

export const TRAVEL_SPEED: Readonly<Record<AgentKind, number>> = { pedestrian: 0.8, bike: 1.8, car: 2.2, bus: 1.6 };
export const TRAFFIC_WEIGHT: Readonly<Record<AgentKind, number>> = { pedestrian: 0.15, bike: 0.25, car: 1.4, bus: 3 };
export const CARE_SHARE = 0.15;
export interface TrafficTrip {
  id: string; groupId: ColectivoId | null; mode: AgentKind; route: Cell[]; people: number;
  purpose: 'routine' | 'care'; seconds: number; busLineId?: string;
}
export interface TrafficGrid {
  width: number; height: number; period: Franja; values: Float32Array;
  byMode: Record<AgentKind, Float32Array>; trips: TrafficTrip[]; busLines: BusLine[];
  /** Task 037: car volume / street capacity per cell (0 = empty, 1 = full, > 1 = jammed). */
  congestion: Float32Array;
  stats: { totalTrips: number; modeTrips: Record<AgentKind, number>; modePercent: Record<AgentKind, number>; averageTripSeconds: number;
    /** Task 037: street cells above capacity, and the average seconds a car loses to congestion and junctions. */
    jammedCells: number; carDelaySeconds: number };
}
export interface TransportChoice { mode: AgentKind; route: Cell[]; seconds: number; busLineId?: string }
const modeRecord = <T>(make: () => T): Record<AgentKind, T> => ({ pedestrian: make(), bike: make(), car: make(), bus: make() });

function ridePath(line: BusLine, from: Cell, to: Cell): Cell[] | null {
  const cycle = line.path.slice(0, -1);
  let best: Cell[] | null = null;
  for (let start = 0; start < cycle.length; start++) {
    if (cellKey(cycle[start]) !== cellKey(from)) continue;
    const ride = [cycle[start]];
    for (let step = 1; step < cycle.length; step++) {
      const cell = cycle[(start + step) % cycle.length]; ride.push(cell);
      if (cellKey(cell) === cellKey(to)) { if (!best || ride.length < best.length) best = ride; break; }
    }
  }
  return best?.map(cell => ({ ...cell })) ?? null;
}

export function chooseTransport(network: RoadNetwork, from: Cell, to: Cell, lines: readonly BusLine[] = []): TransportChoice | null {
  const walking = findPath(network, from, to, 'pedestrian');
  if (!walking || walking.length < 2) return null;
  const length = walking.length - 1;
  if (length <= 8) return { mode: 'pedestrian', route: walking, seconds: length / TRAVEL_SPEED.pedestrian };
  let bus: TransportChoice | null = null;
  for (const line of lines) {
    for (const origin of line.stops.filter(stop => distance(from, stop) <= 3)) {
      for (const destination of line.stops.filter(stop => distance(to, stop) <= 3 && cellKey(stop) !== cellKey(origin))) {
        const access = findPath(network, from, origin, 'pedestrian');
        const exit = findPath(network, destination, to, 'pedestrian');
        if (!access || !exit) continue;
        const route = ridePath(line, origin, destination);
        if (!route || !route.every(cell => { const road = network.roads.get(cellKey(cell)); return road && road.type !== 'vianants'; })) continue;
        const dwell = route.slice(0, -1).filter(cell => line.stops.some(stop => cellKey(stop) === cellKey(cell))).length;
        const seconds = (route.length - 1) / TRAVEL_SPEED.bus + (access.length + exit.length - 2) / TRAVEL_SPEED.pedestrian + 3 + dwell;
        if (!bus || seconds < bus.seconds) bus = { mode: 'bus', route, seconds, busLineId: line.id };
      }
    }
  }
  if (bus) return bus;
  const bikeCells = walking.filter(cell => network.roads.get(cellKey(cell))?.bikeLane).length;
  if (bikeCells / walking.length >= 0.5) return { mode: 'bike', route: walking, seconds: length / TRAVEL_SPEED.bike };
  const car = findPath(network, from, to, 'car');
  return car ? { mode: 'car', route: car, seconds: (car.length - 1) / TRAVEL_SPEED.car }
    : { mode: 'pedestrian', route: walking, seconds: length / TRAVEL_SPEED.pedestrian };
}

/** `warm` (task 037): congestion from the previous result on the same streets — one routing pass instead of two. */
export function computeTraffic(map: MapData, state: GameState, period: Franja = state.time.period,
  network: RoadNetwork = createRoadNetwork(state.roads), warm: Float32Array | null = null): TrafficGrid {
  network.update(state.roads);
  const lines = usableBusLines(state, network);
  const result: TrafficGrid = { width: map.width, height: map.height, period, values: new Float32Array(map.width * map.height),
    byMode: modeRecord(() => new Float32Array(map.width * map.height)), trips: [], busLines: lines,
    congestion: new Float32Array(map.width * map.height),
    stats: { totalTrips: 0, modeTrips: modeRecord(() => 0), modePercent: modeRecord(() => 0), averageTripSeconds: 0, jammedCells: 0, carDelaySeconds: 0 } };
  const carTrips: Array<{ trip: TrafficTrip; from: Cell; to: Cell; freeSeconds: number }> = [];
  const jobs = state.buildings.filter(building => building.jobs * building.occupancy > 0).map(building => building.cell);
  const shops = state.buildings.filter(building => building.zone === 'commercial' && building.occupancy > 0).map(building => building.cell);
  const parks = map.tiles.flatMap((tile, index) => tile === 'park' ? [{ x: index % map.width, y: Math.floor(index / map.width) }] : []);
  const activity = [
    ...state.items.map(item => ({ cell: item.cell, value: (catalog.find(entry => entry.id === item.itemId)?.effects ?? [])
      .filter(effect => effect.layer === 'activity' && effect.periods.includes(period)).reduce((sum, effect) => sum + effect.delta, 0) })),
    ...shops.map(cell => ({ cell, value: 8 })), ...parks.map(cell => ({ cell, value: 12 })),
  ].filter(site => site.value > 0 && network.entrances(site.cell, 'pedestrian').length).sort((a, b) => b.value - a.value);
  const leisure = activity.map(site => site.cell);
  const schools = state.items.filter(item => item.itemId === 'school' || item.itemId === 'playground').map(item => item.cell);
  const markets = [...state.items.filter(item => item.itemId === 'market').map(item => item.cell), ...shops];
  const validIndex = (cell: Cell) => cell.x >= 0 && cell.x < map.width && cell.y >= 0 && cell.y < map.height;
  function addTrip(from: Cell, to: Cell, people: number, groupId: ColectivoId | null, purpose: TrafficTrip['purpose']): void {
    if (people <= 0) return;
    const choice = chooseTransport(network, from, to, lines);
    if (!choice) return;
    const trip: TrafficTrip = { ...choice, id: `trip-${result.trips.length}`, people, groupId, purpose };
    result.trips.push(trip);
    result.stats.totalTrips += people; result.stats.modeTrips[choice.mode] += people;
    // Task 037: car routes and times come from the congestion-aware assignment below.
    if (choice.mode === 'car') { carTrips.push({ trip, from, to, freeSeconds: choice.seconds }); return; }
    result.stats.averageTripSeconds += choice.seconds * people;
    // Bus passengers share the physical fleet below; they never each emit a bus's traffic.
    if (choice.mode !== 'bus') for (const cell of choice.route) {
      if (validIndex(cell)) result.byMode[choice.mode][cell.y * map.width + cell.x] += people;
    }
  }
  const homes = state.buildings.filter(building => building.residents > 0);
  for (let index = 0; index < homes.length; index++) {
    const home = homes[index];
    for (let groupIndex = 0; groupIndex < COLECTIVOS.length; groupIndex++) {
      const group = COLECTIVOS[groupIndex];
      const work = group === 'gent_gran' ? shops[index % shops.length] ?? leisure[0] ?? jobs[index % jobs.length]
        : jobs[(index + groupIndex) % jobs.length] ?? leisure[0];
      const outing = leisure[(index + groupIndex) % Math.min(4, leisure.length)] ?? work;
      const studentPlace = leisure[0] ?? work;
      const destination = period === 'mati' ? (group === 'estudiants' ? studentPlace : work)
        : period === 'tarda' || period === 'nit' ? outing : home.cell;
      if (!destination) continue;
      const youthful = group === 'joves' || group === 'estudiants';
      const factor = period === 'mati' ? 0.85 : period === 'tarda' ? 0.55 : period === 'nit'
        ? (youthful ? (state.time.dayOfWeek >= 5 ? 0.8 : 0.6) : 0.12) : 0.025;
      const returning = period === 'matinada' || (period === 'nit' && !youthful);
      const origin = returning ? (period === 'matinada' ? outing : work) : home.cell;
      const target = returning ? home.cell : destination;
      if (origin) addTrip(origin, target, home.residents * RESIDENT_SHARES[group] * factor, group, 'routine');
    }
    if ((period === 'mati' || period === 'tarda') && schools.length && markets.length) {
      const school = schools[index % schools.length], market = markets[index % markets.length];
      const chain = [home.cell, school, market, home.cell];
      for (let leg = 0; leg < chain.length - 1; leg++) addTrip(chain[leg], chain[leg + 1], home.residents * CARE_SHARE, null, 'care');
    }
  }
  assignCars(network, state, map, carTrips, result, warm);
  for (const line of lines) for (const cell of line.path.slice(0, -1)) {
    if (validIndex(cell)) result.byMode.bus[cell.y * map.width + cell.x] += 1;
  }
  for (const road of state.roads) {
    if (!validIndex(road.cell)) continue;
    const index = road.cell.y * map.width + road.cell.x;
    const load = (Object.keys(TRAFFIC_WEIGHT) as AgentKind[]).reduce((sum, mode) => sum + result.byMode[mode][index] * TRAFFIC_WEIGHT[mode], 0);
    result.values[index] = Math.min(100, load * 2);
  }
  if (result.stats.totalTrips) {
    result.stats.averageTripSeconds /= result.stats.totalTrips;
    for (const mode of Object.keys(result.stats.modePercent) as AgentKind[]) result.stats.modePercent[mode] = 100 * result.stats.modeTrips[mode] / result.stats.totalTrips;
  }
  return result;
}

/**
 * Task 037: two-pass traffic assignment. Cars first take the fastest route at free flow; then the load of each
 * street (volume / capacity) slows it down (BPR) and makes junctions wait (yield, or the light cycle), and cars
 * re-route; the final volume is the average of both passes (method of successive averages), so busy streets
 * spread their traffic instead of all cars flipping to the same alternative.
 */
function assignCars(network: RoadNetwork, state: GameState, map: MapData,
  trips: Array<{ trip: TrafficTrip; from: Cell; to: Cell; freeSeconds: number }>, result: TrafficGrid, warm: Float32Array | null = null): void {
  const { nodes } = network.graph();
  const n = nodes.length;
  if (!n) return;
  const junctions = junctionKeys(state.roads), lights = lightKeys(state);
  const isJunction = nodes.map(node => junctions.has(cellKey(node.cell)));
  const hasLight = nodes.map(node => lights.has(cellKey(node.cell)));
  const capacity = nodes.map(node => ROAD_INFO[node.type].capacity || 1);
  const costs = (load: Float64Array | null): Float64Array => {
    const cost = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const info = ROAD_INFO[nodes[i].type];
      if (!info.carSpeed) { cost[i] = Infinity; continue; }
      const l = load ? load[i] : 0;
      cost[i] = congestionFactor(l) / info.carSpeed + (isJunction[i] ? junctionDelay(hasLight[i], l) : 0);
    }
    return cost;
  };
  const assign = (cost: Float64Array): Float64Array => {
    const router = new CarRouter(network, cost);
    const volume = new Float64Array(n);
    const { indices } = network.graph();
    for (const entry of trips) {
      const found = router.route(entry.from, entry.to);
      if (found) { entry.trip.route = found.route; entry.trip.seconds = found.seconds; }
      for (const cell of entry.trip.route) { const i = indices.get(cellKey(cell)); if (i !== undefined) volume[i] += entry.trip.people / 1.5; }
    }
    return volume;
  };
  const loadOf = (volume: Float64Array) => Float64Array.from(volume, (v, i) => v / capacity[i]);
  let volume: Float64Array;
  if (warm) {
    // Same streets as last time (only buildings changed): start from the known congestion, one pass.
    const known = Float64Array.from(nodes, node => warm[node.cell.y * map.width + node.cell.x] ?? 0);
    volume = assign(costs(known));
  } else {
    const first = assign(costs(null));
    const second = assign(costs(loadOf(first)));
    volume = Float64Array.from(first, (v, i) => (v + second[i]) / 2);
  }
  const load = loadOf(volume);
  const finalCost = costs(load);
  // Final car times with the averaged load; delay = time lost against free flow.
  const { indices } = network.graph();
  let delay = 0, cars = 0;
  for (const entry of trips) {
    let seconds = 0;
    for (const cell of entry.trip.route) { const i = indices.get(cellKey(cell)); if (i !== undefined && Number.isFinite(finalCost[i])) seconds += finalCost[i]; }
    entry.trip.seconds = seconds || entry.trip.seconds;
    result.stats.averageTripSeconds += entry.trip.seconds * entry.trip.people;
    delay += Math.max(0, entry.trip.seconds - entry.freeSeconds) * entry.trip.people; cars += entry.trip.people;
  }
  result.stats.carDelaySeconds = cars ? delay / cars : 0;
  for (let i = 0; i < n; i++) {
    const { x, y } = nodes[i].cell;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
    result.byMode.car[y * map.width + x] += volume[i];
    result.congestion[y * map.width + x] = Math.min(3, load[i]);
    if (load[i] > 1) result.stats.jammedCells++;
  }
}

export function createTrafficSimulation(map: MapData) {
  const network = createRoadNetwork([]);
  let previous = '', previousStreets = '', grid: TrafficGrid | null = null, recalculations = 0;
  return {
    network,
    get recalculations() { return recalculations; },
    update(state: GameState, period: Franja = state.time.period): TrafficGrid {
      const signature = JSON.stringify([period, state.time.dayOfWeek, state.roads,
        state.buildings.map(b => [b.uid, b.cell, b.zone, b.residents, b.jobs, b.occupancy]), state.items, state.busLines]);
      if (!grid || signature !== previous) {
        // Task 037: same streets, items and period as before → warm start from the previous congestion.
        const streets = JSON.stringify([period, state.roads, state.items.filter(item => item.itemId.startsWith('semafor'))]);
        const warm = grid && streets === previousStreets ? grid.congestion : null;
        grid = computeTraffic(map, state, period, network, warm); previous = signature; previousStreets = streets; recalculations++;
      }
      return grid;
    },
  };
}
