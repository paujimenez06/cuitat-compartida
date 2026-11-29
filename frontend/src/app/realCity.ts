import type { Building, GameState, MapData, Road } from '../core/contracts';
import { createGame } from '../engine/state';
import { COMMERCIAL_JOBS, RESIDENTIAL_MIN_RESIDENTS, WORK_JOBS } from '../sim/constants';
import city from '../config/map-real-city.json';
import { lleidaState } from '../lleida/events';

const ROAD_TYPES = ['vianants', 'carrer', 'avinguda'] as const;
const ZONES = ['residential', 'commercial', 'work'] as const;

/**
 * Real-Lleida demo (`?lleida`): the game starts with every real street and building of the city snapped to the grid
 * (scripts/lleida-real/build-game-map.mjs → map-real-city.json). Each building keeps its real use and its height
 * class (1–2 floors, 3–5, 6+). The first village of the map stays as it is.
 */
export function createRealCity(map: MapData): GameState {
  const state = createGame(map);
  const key = (x: number, y: number) => `${x},${y}`;
  const village = new Set(state.buildings.map(b => key(b.cell.x, b.cell.y)));
  const roads = new Map<string, Road>(state.roads.map(r => [key(r.cell.x, r.cell.y), r]));
  for (const [x, y, type] of city.roads) {
    if (village.has(key(x, y))) continue;
    roads.set(key(x, y), { cell: { x, y }, type: ROAD_TYPES[type], bikeLane: false });
  }
  state.roads = [...roads.values()];
  const buildings: Building[] = [...state.buildings];
  city.buildings.forEach(([x, y, zoneIndex, level], k) => {
    if (roads.has(key(x, y)) || village.has(key(x, y))) return;
    const zone = ZONES[zoneIndex], density = level as 1 | 2 | 3;
    const residents = zone === 'residential' ? (RESIDENTIAL_MIN_RESIDENTS + (k % 3)) * density : 0;
    const jobs = zone === 'commercial' ? COMMERCIAL_JOBS * density : zone === 'work' ? WORK_JOBS * density : 0;
    buildings.push({ uid: `lleida-${x}-${y}`, cell: { x, y }, zone, density, residents, jobs, occupancy: 1, satisfaction: 62 });
  });
  state.buildings = buildings;
  // Furniture of the village that a real street now covers goes away.
  state.items = state.items.filter(item => !roads.has(key(item.cell.x, item.cell.y)) || item.side);
  state.milestone = 'capital';
  // The city is born already big: the Aplec del Caragol waits for the presenter (key C) instead of popping up on load.
  lleidaState(state).aplec = 'done';
  state.money = 250000;
  return state;
}
