import { describe, expect, it } from "vitest";
import type { CatalogItem, MapData, PlacedItem, Road } from "../core/contracts";
import { map, catalog, protagonists } from "../config";
import {
  canPlaceItem,
  canPlaceRoad,
  inBounds,
  isAdjacentToRoad,
  straightLine,
  tileAt,
} from "./grid";

const blank = (): MapData => ({
  ...structuredClone(map),
  width: 6,
  height: 5,
  tiles: new Array(30).fill("grass"),
  initialRoads: [],
  initialBuildings: [],
  initialItems: [],
  landmarks: [],
  districts: [],
  riverPath: [],
});
const road = (x: number, y: number): Road => ({
  cell: { x, y },
  type: "carrer",
  bikeLane: false,
});
const bench = catalog.find((item) => item.id === "bench")!;

describe("grid utilities", () => {
  it("checks integer coordinates and reads tiles row by row", () => {
    const grid = blank();
    grid.tiles[9] = "water";
    expect(tileAt(grid, { x: 3, y: 1 })).toBe("water");
    expect(inBounds(grid, { x: 5, y: 4 })).toBe(true);
    for (const cell of [
      { x: -1, y: 0 },
      { x: 6, y: 0 },
      { x: 0, y: 5 },
      { x: NaN, y: 0 },
      { x: 0.5, y: 0 },
    ]) {
      expect(inBounds(grid, cell)).toBe(false);
      expect(tileAt(grid, cell)).toBeUndefined();
    }
  });
  it("snaps diagonal drags to the dominant axis, including reversed and zero-length drags", () => {
    expect(straightLine({ x: 1, y: 1 }, { x: 4, y: 3 })).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 },
    ]);
    expect(straightLine({ x: 4, y: 4 }, { x: 3, y: 1 })).toEqual([
      { x: 4, y: 4 },
      { x: 4, y: 3 },
      { x: 4, y: 2 },
      { x: 4, y: 1 },
    ]);
    expect(straightLine({ x: 3, y: 3 }, { x: 1, y: 1 })).toEqual([
      { x: 3, y: 3 },
      { x: 2, y: 3 },
      { x: 1, y: 3 },
    ]);
    expect(straightLine({ x: 0, y: 0 }, { x: 0, y: 0 })).toEqual([
      { x: 0, y: 0 },
    ]);
    expect(straightLine({ x: 0.5, y: 0 }, { x: 3, y: 0 })).toEqual([]);
  });
  it("requires orthogonal road adjacency, not diagonal or same-cell contact", () => {
    expect(isAdjacentToRoad([road(2, 2)], { x: 2, y: 3 })).toBe(true);
    expect(isAdjacentToRoad([road(2, 2)], { x: 3, y: 3 })).toBe(false);
    expect(isAdjacentToRoad([road(2, 2)], { x: 2, y: 2 })).toBe(false);
  });
  it("rejects hills, buildings, empty and out-of-bounds road paths, with explicit bridge permission", () => {
    const grid = blank();
    grid.tiles[7] = "hill";
    grid.tiles[8] = "water";
    grid.tiles[9] = "building";
    expect(
      canPlaceRoad(grid, [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ]),
    ).toBe(true);
    expect(canPlaceRoad(grid, [{ x: 1, y: 1 }], true)).toBe(false);
    expect(canPlaceRoad(grid, [{ x: 2, y: 1 }])).toBe(false);
    expect(canPlaceRoad(grid, [{ x: 2, y: 1 }], true)).toBe(true);
    expect(canPlaceRoad(grid, [{ x: 3, y: 1 }], true)).toBe(false);
    expect(canPlaceRoad(grid, [{ x: 6, y: 1 }])).toBe(false);
    expect(canPlaceRoad(grid, [])).toBe(false);
  });
  it("requires an unoccupied, road-adjacent item footprint", () => {
    const grid = blank(),
      roads = [road(2, 1)];
    grid.tiles[8] = "road";
    expect(canPlaceItem(grid, roads, [], { x: 2, y: 2 }, bench)).toBe(true);
    expect(canPlaceItem(grid, roads, [], { x: 4, y: 4 }, bench)).toBe(false);
    expect(canPlaceItem(grid, roads, [], { x: 2, y: 1 }, bench)).toBe(false);
    const items: PlacedItem[] = [
      { uid: "one", itemId: "bench", cell: { x: 2, y: 2 } },
    ];
    expect(canPlaceItem(grid, roads, items, { x: 2, y: 2 }, bench)).toBe(false);
    grid.tiles[14] = "water";
    expect(canPlaceItem(grid, roads, [], { x: 2, y: 2 }, bench)).toBe(false);
  });
  it("checks all cells of large footprints and existing large objects", () => {
    const grid = blank(),
      park = catalog.find((item) => item.id === "small_park")!;
    expect(canPlaceItem(grid, [road(1, 0)], [], { x: 1, y: 1 }, park)).toBe(
      true,
    );
    expect(canPlaceItem(grid, [road(5, 3)], [], { x: 5, y: 4 }, park)).toBe(
      false,
    );
    grid.tiles[14] = "hill";
    expect(canPlaceItem(grid, [road(1, 0)], [], { x: 1, y: 1 }, park)).toBe(
      false,
    );
    const free = blank(),
      existing = [{ uid: "park", itemId: "small_park", cell: { x: 1, y: 1 } }];
    expect(
      canPlaceItem(
        free,
        [road(2, 3)],
        existing,
        { x: 2, y: 2 },
        bench,
        catalog,
      ),
    ).toBe(false);
    const standalone: CatalogItem = { ...bench, requiresRoad: false };
    expect(canPlaceItem(free, [], [], { x: 4, y: 4 }, standalone)).toBe(true);
  });
});

describe("initial Lleida map", () => {
  it("contains a complete 64×48 grid and a diagonal river", () => {
    expect([map.width, map.height, map.tiles.length]).toEqual([64, 48, 3072]);
    expect(map.riverPath.length).toBeGreaterThan(4);
    expect(map.riverPath[0].x - map.riverPath.at(-1)!.x).toBeGreaterThan(15);
    expect(map.tiles.filter((tile) => tile === "water").length).toBeGreaterThan(
      140,
    );
  });
  it("places every landmark footprint and district inside the map", () => {
    expect(map.landmarks.some((landmark) => landmark.id === "seu_vella")).toBe(
      true,
    );
    for (const landmark of map.landmarks)
      for (let y = 0; y < landmark.size.height; y++)
        for (let x = 0; x < landmark.size.width; x++) {
          const cell = { x: landmark.cell.x + x, y: landmark.cell.y + y };
          expect(inBounds(map, cell)).toBe(true);
          expect(tileAt(map, cell)).toBe("hill");
        }
    for (const district of map.districts) {
      expect(district.cells.length).toBeGreaterThan(0);
      expect(district.cells.every((cell) => inBounds(map, cell))).toBe(true);
    }
    expect(map.districts.map((district) => district.name)).toEqual(
      expect.arrayContaining(["Centre Històric", "La Ribera", "Cappont"]),
    );
    expect(
      map.districts.filter((district) => district.bank === "a").length,
    ).toBeGreaterThanOrEqual(3);
  });
  it("starts with 20 homes, a bar, 50 residents and connected roads on bank a only", () => {
    expect(
      map.initialBuildings.filter(
        (building) => building.zone === "residential",
      ),
    ).toHaveLength(20);
    expect(
      map.initialBuildings.filter((building) => building.zone === "commercial"),
    ).toHaveLength(1);
    expect(map.initialBuildings.reduce((n, b) => n + b.residents, 0)).toBe(50);
    const farBank = new Set(
      map.districts
        .filter((d) => d.bank === "b")
        .flatMap((d) => d.cells.map((cell) => `${cell.x},${cell.y}`)),
    );
    for (const entry of [
      ...map.initialRoads,
      ...map.initialBuildings,
      ...map.initialItems,
    ]) {
      expect(inBounds(map, entry.cell)).toBe(true);
      expect(farBank.has(`${entry.cell.x},${entry.cell.y}`)).toBe(false);
    }
    expect(map.tiles).not.toContain("bridge");
    for (const road of map.initialRoads)
      expect(tileAt(map, road.cell)).toBe("road");
    const visited = new Set<string>(),
      queue = [map.initialRoads[0].cell];
    const roadKeys = new Set(
      map.initialRoads.map((road) => `${road.cell.x},${road.cell.y}`),
    );
    while (queue.length) {
      const cell = queue.shift()!,
        k = `${cell.x},${cell.y}`;
      if (visited.has(k)) continue;
      visited.add(k);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        if (
          roadKeys.has(`${next.x},${next.y}`) &&
          !visited.has(`${next.x},${next.y}`)
        )
          queue.push(next);
      }
    }
    expect(visited.size).toBe(map.initialRoads.length);
    for (const building of map.initialBuildings)
      expect(isAdjacentToRoad(map.initialRoads, building.cell)).toBe(true);
  });
  it("uses real protagonist locations, with Jordi above the bar and Montse across from the square", () => {
    const initial = protagonists.filter(
      (person) => person.unlockMilestone === "poble",
    );
    expect(initial).toHaveLength(4);
    for (const person of initial) {
      expect(tileAt(map, person.home)).toBe("building");
      expect(
        map.initialBuildings.some(
          (b) => b.cell.x === person.home.x && b.cell.y === person.home.y,
        ),
      ).toBe(true);
      for (const entry of person.routine)
        expect(entry.cell && inBounds(map, entry.cell)).toBe(true);
    }
    const jordi = initial.find((person) => person.id === "jordi")!;
    expect(jordi.home).toEqual(jordi.work);
    expect(
      map.initialBuildings.find((b) => b.uid === "bar-jordi")!.cell,
    ).toEqual(jordi.home);
    const montse = initial.find((person) => person.id === "montse")!;
    expect(tileAt(map, { x: montse.home.x, y: montse.home.y + 1 })).toBe(
      "road",
    );
    expect(tileAt(map, { x: montse.home.x, y: montse.home.y + 2 })).toBe(
      "park",
    );
    for (const person of protagonists.filter(
      (person) => person.unlockMilestone !== "poble",
    )) {
      expect(tileAt(map, person.home)).toBe("grass");
      expect(person.work === null || tileAt(map, person.work) === "grass").toBe(
        true,
      );
    }
  });
  it("places catalog items without overlaps and beside roads", () => {
    const placed: PlacedItem[] = [];
    for (const item of map.initialItems) {
      const definition = catalog.find((entry) => entry.id === item.itemId)!;
      expect(definition).toBeDefined();
      expect(
        canPlaceItem(
          map,
          map.initialRoads,
          placed,
          item.cell,
          definition,
          catalog,
        ),
      ).toBe(true);
      placed.push(item);
    }
  });
});
