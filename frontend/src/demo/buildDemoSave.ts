import { map as baseMap } from '../config';
import type { Cell, GameState, RoadType, ZoneType } from '../core/contracts';
import { Engine, population } from '../engine';
import { canPlaceRoad, straightLine, tileAt } from '../engine/grid';
import { growthTick, paintZones } from '../sim';

/** Free plaza cell next to the street where the demo places the terrace (next to Montse's home). */
export const DEMO_TERRACE_CELL: Cell = { x: 15, y: 23 };

/** Roads the demo city adds to the starter village (all on the starting bank). */
const ROADS: Array<{ from: Cell; to: Cell; type?: RoadType }> = [
  // South: the "Espai de creixement".
  { from: { x: 6, y: 30 }, to: { x: 6, y: 46 } },
  { from: { x: 14, y: 30 }, to: { x: 14, y: 46 } },
  { from: { x: 22, y: 30 }, to: { x: 22, y: 37 } },
  { from: { x: 2, y: 21 }, to: { x: 2, y: 45 } },
  { from: { x: 2, y: 33 }, to: { x: 21, y: 33 }, type: 'avinguda' },
  { from: { x: 2, y: 37 }, to: { x: 21, y: 37 } },
  { from: { x: 2, y: 41 }, to: { x: 19, y: 41 } },
  { from: { x: 2, y: 45 }, to: { x: 17, y: 45 } },
  // North, between the Seu Vella hill and the river.
  { from: { x: 1, y: 18 }, to: { x: 29, y: 18 } },
  { from: { x: 2, y: 18 }, to: { x: 2, y: 21 } },
  { from: { x: 6, y: 18 }, to: { x: 6, y: 20 } },
  { from: { x: 22, y: 18 }, to: { x: 22, y: 20 } },
  { from: { x: 26, y: 18 }, to: { x: 26, y: 23 } },
];

/** Which zone each band of the new city gets. Everything else near a road is residential. */
function zoneFor(cell: Cell): ZoneType {
  if (cell.y >= 31 && cell.y <= 35) return 'commercial'; // along the avenue
  if (cell.y >= 43 || (cell.y <= 19 && cell.x >= 20)) return 'work';
  return 'residential';
}

const TARGET_POPULATION = 520;
const MAX_GAME_SECONDS = 60 * 60;

/**
 * Deterministic "Ciutat petita" save for the jury demo (GDD 16): ~500 inhabitants,
 * Josep and Amina already in town, morning of a weekday, no conflict open yet.
 * The first night still triggers the scripted noise conflict at the plaza.
 */
export function buildDemoSave(): GameState {
  const map = structuredClone(baseMap);
  const engine = new Engine(map);
  const state = engine.state;
  state.money = 50_000; // building the demo city is not part of the demo

  for (const road of ROADS) {
    const cells = straightLine(road.from, road.to).filter(cell =>
      canPlaceRoad(map, [cell]) && !state.roads.some(r => r.cell.x === cell.x && r.cell.y === cell.y));
    if (cells.length) engine.buyRoad(road.type ?? 'carrer', cells);
  }

  const zones: Record<ZoneType, Cell[]> = { residential: [], commercial: [], work: [] };
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const cell = { x, y };
      if (tileAt(map, cell) !== 'grass') continue;
      const district = map.districts.find(d => d.cells.some(c => c.x === x && c.y === y));
      if (district?.bank === 'b') continue;
      zones[zoneFor(cell)].push(cell);
    }
  }
  // paintZones keeps only cells close enough to a road.
  for (const type of ['commercial', 'work', 'residential'] as const) paintZones(state, map, zones[type], type, engine.config);

  engine.setSpeed(4);
  let elapsed = 0;
  while (elapsed < MAX_GAME_SECONDS && (population(state) < TARGET_POPULATION || state.milestone !== 'ciutat_petita')) {
    const before = (state.time.day + state.time.dayProgress) * engine.config.balance.time.daySeconds;
    engine.advance(1);
    const after = (state.time.day + state.time.dayProgress) * engine.config.balance.time.daySeconds;
    const growth = growthTick(state, map, after - before, engine.config);
    if (growth.created.length || growth.densified.length) engine.bus.emit('buildingsChanged', { buildings: state.buildings });
    elapsed += after - before;
  }

  // Start the demo on a calm weekday morning, at normal speed, with money to play.
  state.time = { day: state.time.day + 1, dayOfWeek: (state.time.day + 1) % 7, dayProgress: 0.02, period: 'mati', speed: 1 };
  state.money = 8_000;
  state.activeConflicts = [];
  state.incidents = [];
  state.petitions = [];
  state.protests = [];
  state.groupModifiers = {};
  state.incomeModifiers = [];
  state.decisions.push({ id: 'mandate-demo', day: state.time.day, kind: 'mandateReview', summary: 'Inici de la demo', impacts: [] });
  engine.refreshHappiness(true);
  return state;
}
