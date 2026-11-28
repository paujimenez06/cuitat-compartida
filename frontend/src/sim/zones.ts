import type {
  Cell,
  GameState,
  MapData,
  Road,
  Zone,
  ZoneType,
} from "../core/contracts";
import { SIDES, hasFrontage, inBounds, neighbour, tileAt } from "../engine/grid";
import { EPSILON } from "./constants";
import type { SimConfig } from "./types";

export const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`;

export function distanceToRoad(roads: readonly Road[], cell: Cell): number {
  return roads.reduce(
    (nearest, road) =>
      Math.min(
        nearest,
        Math.abs(road.cell.x - cell.x) + Math.abs(road.cell.y - cell.y),
      ),
    Infinity,
  );
}

/** Configuration terrain is immutable; current occupancy comes from GameState. */
export function canZoneCell(
  state: GameState,
  map: MapData,
  cell: Cell,
  config: SimConfig,
): boolean {
  if (!inBounds(map, cell) || tileAt(map, cell) !== "grass") return false;
  if (
    state.roads.some((road) => cellKey(road.cell) === cellKey(cell)) ||
    state.buildings.some((building) => cellKey(building.cell) === cellKey(cell))
  )
    return false;
  for (const placed of state.items) {
    const size = config.catalog.find((item) => item.id === placed.itemId)
      ?.size ?? { width: 1, height: 1 };
    if (
      cell.x >= placed.cell.x &&
      cell.x < placed.cell.x + size.width &&
      cell.y >= placed.cell.y &&
      cell.y < placed.cell.y + size.height
    )
      return false;
  }
  // Skylines rule: every lot touches a street (carrer, avinguda or vianants; not a bridge).
  return hasFrontage(state.roads, cell, map);
}

/**
 * Cells to zone when the player drags along a street: both sidewalks of every road cell
 * in the line. Non-road cells in the line are kept as they are (dragging along a row).
 */
export function zoneCellsAlongRoad(state: GameState, line: readonly Cell[]): Cell[] {
  const roads = new Set(state.roads.map((road) => cellKey(road.cell)));
  const out = new Map<string, Cell>();
  for (const cell of line) {
    if (!roads.has(cellKey(cell))) { out.set(cellKey(cell), { ...cell }); continue; }
    for (const side of SIDES) {
      const next = neighbour(cell, side);
      if (!roads.has(cellKey(next))) out.set(cellKey(next), next);
    }
  }
  return [...out.values()];
}

export interface ZonePaintPlan {
  zones: Zone[];
  cost: number;
  affordable: boolean;
}

/** Shared dry-run for previews and the atomic purchase. No state mutation. */
export function planZonePaint(
  state: GameState,
  map: MapData,
  cells: readonly Cell[],
  zoneType: ZoneType,
  config: SimConfig,
): ZonePaintPlan {
  const item = config.catalog.find(
    (entry) => entry.category === "zones" && entry.zoneType === zoneType,
  );
  if (!item || !Number.isFinite(item.cost) || item.cost < 0)
    return { zones: [], cost: 0, affordable: false };
  const existing = new Map(
    state.zones.map((zone) => [cellKey(zone.cell), zone]),
  );
  const seen = new Set<string>();
  const zones: Zone[] = [];
  let newCount = 0;
  for (const cell of cells) {
    const key = cellKey(cell);
    if (seen.has(key)) continue;
    seen.add(key);
    if (
      !canZoneCell(state, map, cell, config) ||
      existing.get(key)?.type === zoneType
    )
      continue;
    zones.push({ cell: { ...cell }, type: zoneType });
    if (!existing.has(key)) newCount++;
  }
  const cost = newCount * item.cost;
  return { zones, cost, affordable: state.money + EPSILON >= cost };
}

function record(
  state: GameState,
  kind: "paintZone" | "unpaintZone",
  count: number,
  zoneType?: ZoneType,
): void {
  const names = {
    residential: "residencial",
    commercial: "comercial",
    work: "de treball",
  };
  let sequence = state.decisions.length + 1;
  while (
    state.decisions.some((decision) => decision.id === `${kind}:${sequence}`)
  )
    sequence++;
  state.decisions.push({
    id: `${kind}:${sequence}`,
    day: state.time.day,
    kind,
    summary:
      kind === "paintZone"
        ? `Zona ${names[zoneType!]} pintada: ${count} caselles.`
        : `S'ha retirat la zonificació de ${count} caselles.`,
    impacts: [],
  });
}

export function paintZones(
  state: GameState,
  map: MapData,
  cells: readonly Cell[],
  zoneType: ZoneType,
  config: SimConfig,
): Zone[] {
  const plan = planZonePaint(state, map, cells, zoneType, config);
  if (!plan.affordable || !plan.zones.length) return [];
  const replacements = new Map(
    plan.zones.map((zone) => [cellKey(zone.cell), zone]),
  );
  state.zones = state.zones.map(
    (zone) => replacements.get(cellKey(zone.cell)) ?? zone,
  );
  const existing = new Set(state.zones.map((zone) => cellKey(zone.cell)));
  state.zones.push(
    ...plan.zones.filter((zone) => !existing.has(cellKey(zone.cell))),
  );
  state.money = Math.max(0, state.money - plan.cost);
  record(state, "paintZone", plan.zones.length, zoneType);
  return plan.zones;
}

export function unpaintZones(state: GameState, cells: readonly Cell[]): Zone[] {
  const selected = new Set(cells.map(cellKey));
  const built = new Set(
    state.buildings.map((building) => cellKey(building.cell)),
  );
  const removed = state.zones.filter(
    (zone) =>
      selected.has(cellKey(zone.cell)) && !built.has(cellKey(zone.cell)),
  );
  if (!removed.length) return [];
  const keys = new Set(removed.map((zone) => cellKey(zone.cell)));
  state.zones = state.zones.filter((zone) => !keys.has(cellKey(zone.cell)));
  record(state, "unpaintZone", removed.length);
  return removed;
}
