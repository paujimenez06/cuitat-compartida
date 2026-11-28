import type {
  CatalogItem,
  Cell,
  MapData,
  PlacedItem,
  Road,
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
      footprint.some((position) => isAdjacentToRoad(roads, position)))
  );
}
