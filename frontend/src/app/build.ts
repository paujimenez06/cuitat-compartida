import type { BuildPreview, CatalogItem, Cell, GameState, MapData, MilestoneId } from '../core/contracts';
import { milestones } from '../config';
import { canPlaceItem, canPlaceRoad, inBounds, isAdjacentToRoad, tileAt } from '../engine/grid';

export const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`;
export function isUnlocked(required: MilestoneId, current: MilestoneId): boolean {
  return milestones.findIndex(m => m.id === current) >= milestones.findIndex(m => m.id === required);
}
export interface Placement {
  preview: BuildPreview;
  bridgeCells: Cell[];
  reason: string | null;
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
    const size = catalog.find(entry => entry.id === item.itemId)?.size ?? {width: 1, height: 1};
    for (let y = 0; y < size.height; y++) for (let x = 0; x < size.width; x++) {
      const cell = { x: item.cell.x + x, y: item.cell.y + y };
      if (inBounds(map, cell)) current.tiles[cell.y * map.width + cell.x] = 'building';
    }
  }
  return current;
}

export function assessPlacement(map: MapData, state: GameState, item: CatalogItem,
  cells: readonly Cell[], catalog: readonly CatalogItem[]): Placement {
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
      reason = 'No es pot traçar sobre edificis, elements o el turó.';
    else if (!fresh.length) reason = 'Aquí ja hi ha un carrer.';
  } else {
    const current = occupiedMap(map, state, catalog, false);
    if (!canPlaceItem(current, state.roads, state.items, cells[0], item, catalog)) {
      const nextToRoad = Array.from({length: item.size.width * item.size.height}, (_, i) =>
        ({x: cells[0].x + i % item.size.width, y: cells[0].y + Math.floor(i / item.size.width)}))
        .some(cell => isAdjacentToRoad(state.roads, cell));
      reason = item.requiresRoad && !nextToRoad ? "Ha d'estar al costat d'un carrer." : 'Aquesta casella està ocupada o no és edificable.';
    }
  }
  if (!reason && state.money < cost) reason = 'No hi ha prou diners.';
  const footprint = !item.roadType && !item.bikeLane && cells.length ? Array.from({length: item.size.width * item.size.height}, (_, i) =>
    ({x: cells[0].x + i % item.size.width, y: cells[0].y + Math.floor(i / item.size.width)})) : [...cells];
  return { preview: { itemId: item.id, cells: footprint, valid: reason === null, cost, radius: item.radius }, bridgeCells, reason };
}
