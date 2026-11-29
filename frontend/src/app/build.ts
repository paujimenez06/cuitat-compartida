import type { BuildPreview, CatalogItem, Cell, GameState, MapData, MilestoneId } from '../core/contracts';
import { milestones } from '../config';
import { junctionKeys } from '../sim/roads';
import { canPlaceItem, canPlaceRoad, hasFrontage, inBounds, sidewalkSpot, tileAt, type SidewalkSpot } from '../engine/grid';

export const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`;
export function isUnlocked(required: MilestoneId, current: MilestoneId): boolean {
  return milestones.findIndex(m => m.id === current) >= milestones.findIndex(m => m.id === required);
}
export interface Placement {
  preview: BuildPreview;
  bridgeCells: Cell[];
  reason: string | null;
  /** Street furniture: where each item goes (road cell + sidewalk side, or a park cell). */
  spots: SidewalkSpot[];
  /** Task 037: for streets, the cells that will really be built (the line stops before an obstacle). */
  cells?: Cell[];
  /** Task 037: the first cell that blocks a street, to mark it on the map with ⛔. */
  blocked?: Cell | null;
}

/**
 * Task 037: a street drawn into a building, an item or the hill stops just before it (like city builders do),
 * instead of rejecting the whole line. `blocked` is the first cell that stops it (null if none).
 */
export function trimRoadLine(map: MapData, state: GameState, cells: readonly Cell[], catalog: readonly CatalogItem[]): { cells: Cell[]; blocked: Cell | null } {
  const occupied = occupiedMap(map, state, catalog);
  const index = cells.findIndex(cell => !canPlaceRoad(occupied, [cell], true));
  return index < 0 ? { cells: [...cells], blocked: null } : { cells: cells.slice(0, index), blocked: { ...cells[index] } };
}

/**
 * Street furniture (task 012): a tap places one item on the first free sidewalk side of a
 * road cell (or in a park); a drag along a street places one every 2 cells on the same side.
 */
export function planSidewalk(map: MapData, state: GameState, item: CatalogItem, cells: readonly Cell[],
  catalog: readonly CatalogItem[]): { spots: SidewalkSpot[]; reason: string | null } {
  const spots: SidewalkSpot[] = [];
  const items = [...state.items];
  let reason: string | null = null;
  let side: SidewalkSpot['side'];
  const picked = cells.length > 1 ? cells.filter((_, i) => i % 2 === 0) : cells;
  for (const cell of picked) {
    const result = sidewalkSpot(map, state.roads, items, catalog, cell, side);
    if (!result.spot) { reason ??= result.reason; continue; }
    side ??= result.spot.side;
    spots.push(result.spot);
    items.push({ uid: `plan-${spots.length}`, itemId: item.id, cell: result.spot.cell, side: result.spot.side });
  }
  return { spots, reason: spots.length ? null : reason ?? 'Tria un carrer o un parc.' };
}

/** Derive occupancy from current public state; never mutate the imported terrain. */
export function occupiedMap(map: MapData, state: GameState, catalog: readonly CatalogItem[], includeItems = true): MapData {
  const current = { ...map, tiles: [...map.tiles] };
  for (const road of state.roads) if (inBounds(map, road.cell)) {
    current.tiles[road.cell.y * map.width + road.cell.x] = tileAt(map, road.cell) === 'water' ? 'bridge' : 'road';
  }
  for (const building of state.buildings) if (inBounds(map, building.cell)) {
    current.tiles[building.cell.y * map.width + building.cell.x] = 'building';
  }
  if (includeItems) for (const item of state.items) {
    const entry = catalog.find(candidate => candidate.id === item.itemId);
    // Task 037: furniture on a sidewalk and traffic lights stand on a street; they never block drawing streets.
    if (entry?.placement === 'sidewalk' || entry?.placement === 'junction') continue;
    const size = entry?.size ?? {width: 1, height: 1};
    for (let y = 0; y < size.height; y++) for (let x = 0; x < size.width; x++) {
      const cell = { x: item.cell.x + x, y: item.cell.y + y };
      if (inBounds(map, cell)) current.tiles[cell.y * map.width + cell.x] = 'building';
    }
  }
  return current;
}

export function assessPlacement(map: MapData, state: GameState, item: CatalogItem,
  requested: readonly Cell[], catalog: readonly CatalogItem[]): Placement {
  const trim = item.roadType && !item.bikeLane && requested.length ? trimRoadLine(map, state, requested, catalog) : null;
  const cells: readonly Cell[] = trim && trim.cells.length ? trim.cells : requested;
  const taken = new Set(state.roads.map(road => cellKey(road.cell)));
  const fresh = cells.filter(cell => !taken.has(cellKey(cell)));
  const bridge = catalog.find(entry => entry.id === 'bridge');
  const bridgeCells = item.roadType ? fresh.filter(cell => tileAt(map, cell) === 'water') : [];
  const selectedRoads = new Map(state.roads.map(road => [cellKey(road.cell), road]));
  const laneCells = [...new Map(cells.map(cell => [cellKey(cell), cell])).values()];
  const cost = item.bikeLane ? laneCells.filter(cell => !selectedRoads.get(cellKey(cell))?.bikeLane).length * item.cost
    : item.roadType ? fresh.reduce((sum, cell) => sum +
    (tileAt(map, cell) === 'water' ? bridge?.cost ?? Infinity : item.cost), 0) : item.cost;
  let reason: string | null = null;
  if (!isUnlocked(item.unlockMilestone, state.milestone)) reason = 'Aquest element encara no està desbloquejat.';
  else if (!cells.length) reason = 'Tria una casella del mapa.';
  else if (item.bikeLane) {
    if (laneCells.some(cell => !selectedRoads.has(cellKey(cell)) || selectedRoads.get(cellKey(cell))!.type === 'vianants'))
      reason = 'El carril bici necessita un carrer existent per a vehicles.';
    else if (laneCells.every(cell => selectedRoads.get(cellKey(cell))!.bikeLane)) reason = 'Aquí ja hi ha carril bici.';
  } else if (item.roadType) {
    if (bridgeCells.length && (!bridge || !isUnlocked(bridge.unlockMilestone, state.milestone)))
      reason = 'Els ponts es desbloquegen a Ciutat petita.';
    else if (!canPlaceRoad(occupiedMap(map, state, catalog), cells, true))
      reason = 'No es pot començar un carrer sobre un edifici, un element o el turó.';
    else if (!fresh.length) reason = 'Aquí ja hi ha un carrer.';
  } else if (item.placement === 'sidewalk') {
    const plan = planSidewalk(map, state, item, cells, catalog);
    reason = plan.reason;
    const cost = plan.spots.length * item.cost;
    if (!reason && state.money < cost) reason = 'No hi ha prou diners.';
    return { preview: { itemId: item.id, cells: plan.spots.map(spot => spot.cell), valid: reason === null, cost, radius: item.radius },
      bridgeCells: [], reason, spots: plan.spots };
  } else if (item.placement === 'junction') {
    // Task 037: a traffic light goes on a junction of 3 or 4 vehicle streets, one per junction.
    const key = cellKey(cells[0]);
    if (!junctionKeys(state.roads).has(key)) reason = `${item.name}: va en un encreuament de 3 o 4 carrers per a cotxes.`;
    else if (state.items.some(placed => catalog.find(entry => entry.id === placed.itemId)?.placement === 'junction' && cellKey(placed.cell) === key))
      reason = 'Aquest encreuament ja té un semàfor o una rotonda.';
  } else if (item.landmark && state.items.some(placed => placed.itemId === item.id)) {
    reason = 'Aquest monument ja és a la ciutat.';
  } else {
    const current = occupiedMap(map, state, catalog, false);
    if (!canPlaceItem(current, state.roads, state.items, cells[0], item, catalog)) {
      const nextToRoad = Array.from({length: item.size.width * item.size.height}, (_, i) =>
        ({x: cells[0].x + i % item.size.width, y: cells[0].y + Math.floor(i / item.size.width)}))
        .some(cell => hasFrontage(state.roads, cell, map));
      reason = item.requiresRoad && !nextToRoad ? "Ha d'estar al costat d'un carrer." : 'Aquesta casella està ocupada o no és edificable.';
    }
  }
  if (!reason && state.money < cost) reason = 'No hi ha prou diners.';
  const footprint = !item.roadType && !item.bikeLane && cells.length ? Array.from({length: item.size.width * item.size.height}, (_, i) =>
    ({x: cells[0].x + i % item.size.width, y: cells[0].y + Math.floor(i / item.size.width)})) : [...cells];
  return { preview: { itemId: item.id, cells: footprint, valid: reason === null, cost, radius: item.radius }, bridgeCells, reason, spots: [],
    ...(trim ? { cells: [...cells], blocked: trim.blocked } : {}) };
}
