import type {
  CatalogItem,
  Cell,
  MapData,
  PlacedItem,
  Road,
  Side,
  TileType,
} from "../core/contracts";

export function inBounds(map: MapData, cell: Cell): boolean {
  return (
    Number.isInteger(cell.x) &&
    Number.isInteger(cell.y) &&
    cell.x >= 0 &&
    cell.y >= 0 &&
    cell.x < map.width &&
    cell.y < map.height
  );
}

export function tileAt(map: MapData, cell: Cell): TileType | undefined {
  return inBounds(map, cell)
    ? map.tiles[cell.y * map.width + cell.x]
    : undefined;
}

/** Inclusive line, snapping ties to the horizontal axis. Input cells stay unchanged. */
export function straightLine(start: Cell, end: Cell): Cell[] {
  if (![start.x, start.y, end.x, end.y].every(Number.isInteger)) return [];
  const horizontal = Math.abs(end.x - start.x) >= Math.abs(end.y - start.y);
  const distance = horizontal ? end.x - start.x : end.y - start.y;
  return Array.from({ length: Math.abs(distance) + 1 }, (_, i) => ({
    x: start.x + (horizontal ? i * Math.sign(distance) : 0),
    y: start.y + (horizontal ? 0 : i * Math.sign(distance)),
  }));
}

export function isAdjacentToRoad(roads: readonly Road[], cell: Cell): boolean {
  return roads.some(
    (road) =>
      Math.abs(road.cell.x - cell.x) + Math.abs(road.cell.y - cell.y) === 1,
  );
}

/** Water is opt-in; existing roads/bridges may be upgraded. */
export function canPlaceRoad(
  map: MapData,
  cells: readonly Cell[],
  allowBridge = false,
): boolean {
  return (
    cells.length > 0 &&
    cells.every((cell) => {
      const tile = tileAt(map, cell);
      return (
        tile === "grass" ||
        tile === "park" ||
        tile === "road" ||
        tile === "bridge" ||
        (tile === "water" && allowBridge)
      );
    })
  );
}

/** The supplied map contains current building/road occupancy; items cover their full catalog footprint. */
export function canPlaceItem(
  map: MapData,
  roads: readonly Road[],
  items: readonly PlacedItem[],
  cell: Cell,
  item: CatalogItem,
  catalog: readonly CatalogItem[] = [item],
): boolean {
  // Street furniture never uses land: see canPlaceSidewalkItem.
  if (item.placement === "sidewalk") return false;
  const occupied = new Set<string>();
  for (const placed of items) {
    const size = catalog.find((entry) => entry.id === placed.itemId)?.size ?? {
      width: 1,
      height: 1,
    };
    for (let y = 0; y < size.height; y++)
      for (let x = 0; x < size.width; x++) {
        occupied.add(`${placed.cell.x + x},${placed.cell.y + y}`);
      }
  }
  const footprint: Cell[] = [];
  for (let y = 0; y < item.size.height; y++)
    for (let x = 0; x < item.size.width; x++)
      footprint.push({ x: cell.x + x, y: cell.y + y });
  return (
    footprint.length > 0 &&
    footprint.every((position) => {
      const tile = tileAt(map, position);
      return (
        (tile === "grass" || tile === "park") &&
        !occupied.has(`${position.x},${position.y}`) &&
        !roads.some(
          (road) => road.cell.x === position.x && road.cell.y === position.y,
        )
      );
    }) &&
    (!item.requiresRoad ||
      footprint.some((position) => hasFrontage(roads, position, map)))
  );
}

// ---------------------------------------------------------------------------
// Frontage and sidewalks (task 012). Every building touches a street; street
// furniture stands on a sidewalk of a road cell (or inside a park/plaza).
// ---------------------------------------------------------------------------

export const SIDES: readonly Side[] = ["n", "e", "s", "w"];
export const SIDE_OFFSET: Readonly<Record<Side, Cell>> = {
  n: { x: 0, y: -1 },
  e: { x: 1, y: 0 },
  s: { x: 0, y: 1 },
  w: { x: -1, y: 0 },
};
const ROAD_RANK = { avinguda: 3, carrer: 2, vianants: 1 } as const;
export const neighbour = (cell: Cell, side: Side): Cell => ({
  x: cell.x + SIDE_OFFSET[side].x,
  y: cell.y + SIDE_OFFSET[side].y,
});
const key = (cell: Cell): string => `${cell.x},${cell.y}`;

/** A road that can be a façade or a sidewalk: bridges (water) do not count. */
function streetAt(roads: readonly Road[], cell: Cell, map?: MapData): Road | undefined {
  const road = roads.find((entry) => entry.cell.x === cell.x && entry.cell.y === cell.y);
  if (!road || !map) return road;
  const tile = tileAt(map, cell);
  return tile === "water" || tile === "bridge" ? undefined : road;
}

/**
 * Side of `cell` that touches a street (orthogonal only), or null. With several, the
 * highest road (avinguda > carrer > vianants); ties in order n, e, s, w.
 */
export function frontageSide(roads: readonly Road[], cell: Cell, map?: MapData): Side | null {
  let best: Side | null = null;
  let rank = 0;
  for (const side of SIDES) {
    const road = streetAt(roads, neighbour(cell, side), map);
    if (road && ROAD_RANK[road.type] > rank) {
      best = side;
      rank = ROAD_RANK[road.type];
    }
  }
  return best;
}

export const hasFrontage = (roads: readonly Road[], cell: Cell, map?: MapData): boolean =>
  frontageSide(roads, cell, map) !== null;

/**
 * Sides of a road cell that are sidewalks: those not continuing into another road.
 * A crossing (roads on every side) accepts any side. Bridges have no sidewalk.
 */
export function sidewalkSides(roads: readonly Road[], roadCell: Cell, map?: MapData): Side[] {
  if (!streetAt(roads, roadCell, map)) return [];
  const open = SIDES.filter((side) => !roads.some((road) => key(road.cell) === key(neighbour(roadCell, side))));
  return open.length ? open : [...SIDES];
}

export type SidewalkSpot = { cell: Cell; side?: Side };

/**
 * Where a street-furniture item can go: on a free sidewalk side of a road cell
 * (max. 2 per cell, one per side), or on a free park/plaza cell (no side).
 * `side` is optional: the first free valid side is chosen.
 */
export function sidewalkSpot(
  map: MapData,
  roads: readonly Road[],
  items: readonly PlacedItem[],
  catalog: readonly CatalogItem[],
  cell: Cell,
  side?: Side,
): { spot: SidewalkSpot | null; reason: string | null } {
  const isSidewalkItem = (placed: PlacedItem): boolean =>
    catalog.find((entry) => entry.id === placed.itemId)?.placement === "sidewalk";
  const here = items.filter((placed) => key(placed.cell) === key(cell));
  if (streetAt(roads, cell, map)) {
    const sides = sidewalkSides(roads, cell, map);
    const taken = new Set(here.filter(isSidewalkItem).map((placed) => placed.side));
    if (taken.size >= 2) return { spot: null, reason: "Aquesta vorera ja és plena." };
    const free = sides.filter((entry) => !taken.has(entry));
    const chosen = side && free.includes(side) ? side : free[0];
    if (!chosen) return { spot: null, reason: "Aquesta vorera ja és plena." };
    return { spot: { cell: { ...cell }, side: chosen }, reason: null };
  }
  if (roads.some((road) => key(road.cell) === key(cell))) {
    return { spot: null, reason: "Els ponts no tenen vorera." };
  }
  if (tileAt(map, cell) === "park") {
    const covered = items.some((placed) => {
      const size = catalog.find((entry) => entry.id === placed.itemId)?.size ?? { width: 1, height: 1 };
      return cell.x >= placed.cell.x && cell.x < placed.cell.x + size.width
        && cell.y >= placed.cell.y && cell.y < placed.cell.y + size.height;
    });
    if (covered) return { spot: null, reason: "Aquest racó del parc ja està ocupat." };
    return { spot: { cell: { ...cell } }, reason: null };
  }
  return { spot: null, reason: "Aquest element va a la vorera d'un carrer o dins d'un parc." };
}
