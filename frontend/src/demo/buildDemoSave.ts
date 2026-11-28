import { map as baseMap } from '../config';
import type { Cell, GameState, RoadType, ZoneType } from '../core/contracts';
import { Engine, population } from '../engine';
import { canPlaceRoad, straightLine, tileAt } from '../engine/grid';
import { growthTick, paintZones } from '../sim';

/** Free plaza cell next to the street where the demo places the terrace (next to Montse's home). */
export const DEMO_TERRACE_CELL: Cell = { x: 15, y: 23 };

/** Roads the demo city adds to the starter village (all on the starting bank).
 *  Blocks are 2 cells deep (a street every 3 cells), so every home touches a street. */
const ROADS: Array<{ from: Cell; to: Cell; type?: RoadType }> = [
  // South: the "Espai de creixement" (rows 31–44), keeping clear of the Gardeny hill.
  { from: { x: 6, y: 30 }, to: { x: 6, y: 38 } },
  { from: { x: 14, y: 30 }, to: { x: 14, y: 38 } },
  { from: { x: 22, y: 30 }, to: { x: 22, y: 44 } },
  { from: { x: 30, y: 32 }, to: { x: 30, y: 44 } },
  { from: { x: 38, y: 32 }, to: { x: 38, y: 44 } },
  { from: { x: 1, y: 32 }, to: { x: 38, y: 32 }, type: 'avinguda' },
  { from: { x: 1, y: 35 }, to: { x: 38, y: 35 } },
  { from: { x: 4, y: 38 }, to: { x: 38, y: 38 } },
  { from: { x: 23, y: 41 }, to: { x: 38, y: 41 } },
  { from: { x: 23, y: 44 }, to: { x: 38, y: 44 } },
  // North: Pardinyes, between the Seu Vella hill and the river.
  { from: { x: 22, y: 5 }, to: { x: 22, y: 20 } },
  { from: { x: 30, y: 5 }, to: { x: 30, y: 17 } },
  { from: { x: 38, y: 5 }, to: { x: 38, y: 17 } },
  { from: { x: 46, y: 5 }, to: { x: 46, y: 17 } },
  { from: { x: 23, y: 17 }, to: { x: 46, y: 17 } },
  { from: { x: 23, y: 14 }, to: { x: 46, y: 14 } },
  { from: { x: 23, y: 11 }, to: { x: 46, y: 11 } },
  { from: { x: 23, y: 8 }, to: { x: 46, y: 8 } },
  { from: { x: 23, y: 5 }, to: { x: 46, y: 5 } },
];

/** Which zone each band of the new city gets. Everything else near a road is residential. */
function zoneFor(cell: Cell): ZoneType {
  if (cell.y >= 31 && cell.y <= 33) return 'commercial'; // along the avenue
  if ((cell.y >= 39 && cell.x >= 23) || (cell.y <= 9 && cell.x >= 23)) return 'work';
  return 'residential';
}

/** Share of buildings already grown to level 2 / level 3 (deterministic by uid), so the demo shows variety. */
const LEVEL_2_SHARE = 0.35;
const LEVEL_3_SHARE = 0.12;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Raises some grown buildings to level 2–3, scaling residents and jobs like densification does. */
function levelUp(state: GameState): void {
  for (const building of state.buildings) {
    if (building.density !== 1 || building.residents + building.jobs === 0) continue;
    const roll = hash(building.uid);
    const level = roll < LEVEL_3_SHARE ? 3 : roll < LEVEL_3_SHARE + LEVEL_2_SHARE ? 2 : 1;
    if (level === 1) continue;
    building.density = level;
    building.residents *= level;
    building.jobs *= level;
  }
}

const TARGET_POPULATION = 520;
/** Game day 8 = Tuesday 9 May. */
export const DEMO_START_DAY = 8;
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

  levelUp(state);
  engine.bus.emit('buildingsChanged', { buildings: state.buildings });

  // Start the demo on a calm weekday morning, at normal speed, with money to play.
  // Tuesday 9 May, two days before the Festa Major (11 May): the jury sees the festival coming.
  state.time = { day: DEMO_START_DAY, dayOfWeek: DEMO_START_DAY % 7, dayProgress: 0.02, period: 'mati', speed: 1 };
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
