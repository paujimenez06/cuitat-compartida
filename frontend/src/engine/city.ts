import type { CatalogItem, Cell, GameState, MapData, PlacedItem } from '../core/contracts';
import { SIDES, frontageSide, hasFrontage, neighbour, sidewalkSpot, tileAt } from './grid';

const key = (cell: Cell): string => `${cell.x},${cell.y}`;

/** Stable 31-bit seed for visual variety, derived from the building uid (FNV-1a). */
export function variantFromUid(uid: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash & 0x7fffffff;
}

export interface NormalizeResult {
  emptied: string[];
  movedItems: string[];
  removedItems: string[];
  refund: number;
}

/**
 * Bring any state (new game, older save) in line with the Skylines rules of task 012:
 * - every building has `facing` and `variant`; buildings without a street are emptied;
 * - street furniture lives on a sidewalk (road cell + side) or inside a park; items left on
 *   buildable land move to the nearest road cell with a free side, or are removed (50 % back).
 */
export interface NormalizeOptions {
  /** Empty buildings without a street (saved games). New games trust the map. */
  emptyWithoutAccess?: boolean;
  /** Money back for street furniture that cannot be relocated. 0 for new games. */
  refundRatio?: number;
}

export function normalizeCity(state: GameState, map: MapData, catalog: readonly CatalogItem[],
  { emptyWithoutAccess = true, refundRatio = 0.5 }: NormalizeOptions = {}): NormalizeResult {
  const result: NormalizeResult = { emptied: [], movedItems: [], removedItems: [], refund: 0 };
  for (const building of state.buildings) {
    building.variant ??= variantFromUid(building.uid);
    const side = frontageSide(state.roads, building.cell, map);
    if (side) building.facing ??= side;
    else {
      building.facing ??= 's';
      if (emptyWithoutAccess && (building.residents > 0 || building.occupancy > 0)) {
        building.residents = 0;
        building.occupancy = 0;
        result.emptied.push(building.uid);
      }
    }
  }
  const sidewalk = (placed: PlacedItem): boolean => catalog.find(item => item.id === placed.itemId)?.placement === 'sidewalk';
  const roads = new Set(state.roads.map(road => key(road.cell)));
  const kept: PlacedItem[] = [];
  const misplaced: PlacedItem[] = [];
  for (const placed of state.items) {
    if (!sidewalk(placed)) { kept.push(placed); continue; }
    const onRoad = roads.has(key(placed.cell));
    if ((onRoad && placed.side) || (!onRoad && tileAt(map, placed.cell) === 'park')) kept.push(placed);
    else misplaced.push(placed);
  }
  for (const placed of misplaced) {
    const candidates = roads.has(key(placed.cell)) ? [placed.cell] : SIDES.map(side => neighbour(placed.cell, side));
    let moved = false;
    for (const cell of candidates) {
      if (!roads.has(key(cell))) continue;
      const { spot } = sidewalkSpot(map, state.roads, kept, catalog, cell);
      if (!spot) continue;
      kept.push({ ...placed, cell: spot.cell, side: spot.side });
      result.movedItems.push(placed.uid);
      moved = true;
      break;
    }
    if (!moved) {
      const cost = catalog.find(item => item.id === placed.itemId)?.cost ?? 0;
      result.refund += cost * refundRatio;
      result.removedItems.push(placed.uid);
    }
  }
  state.items = kept;
  state.money += result.refund;
  return result;
}

export interface RoadRemovalPlan {
  cells: Cell[];
  refund: number;
  /** Street furniture on the removed road cells (retired, 50 % back). */
  items: PlacedItem[];
  /** Buildings that keep no street at all (they will be emptied). */
  buildingsWithoutAccess: string[];
}

/** Dry run for the preview: what demolishing these road cells would do. No mutation. */
export function planRoadRemoval(state: GameState, map: MapData, catalog: readonly CatalogItem[], cells: readonly Cell[], refundRatio = 0.5): RoadRemovalPlan {
  const wanted = new Set(cells.map(key));
  const removed = state.roads.filter(road => wanted.has(key(road.cell)));
  const removedKeys = new Set(removed.map(road => key(road.cell)));
  const remaining = state.roads.filter(road => !removedKeys.has(key(road.cell)));
  const bridge = catalog.find(item => item.id === 'bridge');
  let refund = 0;
  for (const road of removed) {
    const water = tileAt(map, road.cell) === 'water';
    const item = water ? bridge : catalog.find(entry => entry.roadType === road.type && !entry.bikeLane);
    refund += (item?.cost ?? 0) * refundRatio;
  }
  const items = state.items.filter(placed => removedKeys.has(key(placed.cell)));
  for (const placed of items) refund += (catalog.find(item => item.id === placed.itemId)?.cost ?? 0) * refundRatio;
  const buildingsWithoutAccess = state.buildings
    .filter(building => (building.residents > 0 || building.occupancy > 0)
      && hasFrontage(state.roads, building.cell, map) && !hasFrontage(remaining, building.cell, map))
    .map(building => building.uid);
  return { cells: removed.map(road => ({ ...road.cell })), refund, items, buildingsWithoutAccess };
}

/** Demolish road cells: 50 % back, furniture on them retired, buildings without access emptied. */
export function removeRoads(state: GameState, map: MapData, catalog: readonly CatalogItem[], cells: readonly Cell[], refundRatio = 0.5): RoadRemovalPlan | null {
  const plan = planRoadRemoval(state, map, catalog, cells, refundRatio);
  if (!plan.cells.length) return null;
  const removed = new Set(plan.cells.map(key));
  state.roads = state.roads.filter(road => !removed.has(key(road.cell)));
  state.items = state.items.filter(placed => !removed.has(key(placed.cell)));
  const empty = new Set(plan.buildingsWithoutAccess);
  for (const building of state.buildings) {
    if (!empty.has(building.uid)) continue;
    building.residents = 0;
    building.occupancy = 0;
  }
  state.money += plan.refund;
  state.decisions.push({
    id: `demolishRoad:${state.decisions.length + 1}`, day: state.time.day, kind: 'demolishRoad',
    summary: `Enderrocament: ${plan.cells.length} ${plan.cells.length === 1 ? 'casella' : 'caselles'} de carrer`
      + (plan.buildingsWithoutAccess.length ? ` · ${plan.buildingsWithoutAccess.length} edificis sense accés` : ''),
    impacts: [],
  });
  return plan;
}

/** Demolish a building: it disappears; its zone stays painted and empty. */
export function removeBuilding(state: GameState, uid: string): boolean {
  const index = state.buildings.findIndex(building => building.uid === uid);
  if (index < 0) return false;
  const [building] = state.buildings.splice(index, 1);
  const zone = { residential: 'residencial', commercial: 'comercial', work: 'de treball' }[building.zone];
  state.decisions.push({
    id: `demolishBuilding:${state.decisions.length + 1}`, day: state.time.day, kind: 'demolishBuilding',
    summary: `Enderrocament d'un edifici ${zone}`, impacts: [],
  });
  return true;
}
