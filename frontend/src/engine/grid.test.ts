import { describe, expect, it } from "vitest";
import type { CatalogItem, MapData, PlacedItem, Road } from "../core/contracts";
import { map, catalog, protagonists } from "../config";
import {
  canPlaceItem,
  canPlaceRoad,
  frontageSide,
  hasFrontage,
  inBounds,
  sidewalkSides,
  sidewalkSpot,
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
/** A 1×1 land item (benches now go on the sidewalk). */
const fountain = catalog.find((item) => item.id === "fountain")!;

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
  it("requires an unoccupied land footprint touching a street", () => {
    const grid = blank(),
      roads = [road(2, 1)];
    grid.tiles[8] = "road";
    expect(canPlaceItem(grid, roads, [], { x: 2, y: 2 }, fountain)).toBe(true);
    expect(canPlaceItem(grid, roads, [], { x: 4, y: 4 }, fountain)).toBe(false);
    expect(canPlaceItem(grid, roads, [], { x: 2, y: 1 }, fountain)).toBe(false);
    const items: PlacedItem[] = [
      { uid: "one", itemId: "fountain", cell: { x: 2, y: 2 } },
    ];
    expect(canPlaceItem(grid, roads, items, { x: 2, y: 2 }, fountain)).toBe(false);
    grid.tiles[14] = "water";
    expect(canPlaceItem(grid, roads, [], { x: 2, y: 2 }, fountain)).toBe(false);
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
        fountain,
        catalog,
      ),
    ).toBe(false);
    const standalone: CatalogItem = { ...fountain, requiresRoad: false };
    expect(canPlaceItem(free, [], [], { x: 4, y: 4 }, standalone)).toBe(true);
  });
  it("never places street furniture on land; it goes on a sidewalk side or inside a park", () => {
    const grid = blank(),
      roads = [road(1, 1), road(2, 1), road(3, 1)],
      bin = catalog.find((item) => item.id === "bin")!;
    grid.tiles[7] = "road";
    grid.tiles[8] = "road";
    grid.tiles[9] = "road";
    expect(canPlaceItem(grid, roads, [], { x: 2, y: 2 }, bin)).toBe(false);
    // Horizontal street: the sidewalks are north and south.
    expect(sidewalkSides(roads, { x: 2, y: 1 }, grid)).toEqual(["n", "s"]);
    const first = sidewalkSpot(grid, roads, [], catalog, { x: 2, y: 1 });
    expect(first.spot).toEqual({ cell: { x: 2, y: 1 }, side: "n" });
    const items: PlacedItem[] = [{ uid: "a", itemId: "bin", cell: { x: 2, y: 1 }, side: "n" }];
    expect(sidewalkSpot(grid, roads, items, catalog, { x: 2, y: 1 }).spot?.side).toBe("s");
    items.push({ uid: "b", itemId: "bench", cell: { x: 2, y: 1 }, side: "s" });
    expect(sidewalkSpot(grid, roads, items, catalog, { x: 2, y: 1 }).reason).toBe("Aquesta vorera ja és plena.");
    // Inside a park: allowed once, without side.
    grid.tiles[4 * 6 + 4] = "park";
    expect(sidewalkSpot(grid, roads, [], catalog, { x: 4, y: 4 }).spot).toEqual({ cell: { x: 4, y: 4 } });
    // On buildable grass: refused.
    expect(sidewalkSpot(grid, roads, [], catalog, { x: 1, y: 4 }).spot).toBeNull();
  });
  it("frontageSide prefers the highest street and ignores diagonals", () => {
    const roads = [road(2, 1), { cell: { x: 3, y: 2 }, type: "avinguda" as const, bikeLane: false }];
    expect(frontageSide(roads, { x: 2, y: 2 })).toBe("e");
    expect(frontageSide([road(3, 3)], { x: 2, y: 2 })).toBeNull();
  });
});

describe("initial Lleida map", () => {
  it("contains a complete 96×72 grid and a diagonal river", () => {
    expect([map.width, map.height, map.tiles.length]).toEqual([96, 72, 6912]);
    expect(map.riverPath.length).toBeGreaterThan(4);
    expect(map.riverPath[0].x - map.riverPath.at(-1)!.x).toBeGreaterThan(15);
    expect(map.tiles.filter((tile) => tile === "water").length).toBeGreaterThan(
      140,
    );
  });
  it("places every landmark footprint and district inside the map", () => {
    for (const id of ["seu_vella", "gardeny"])
      expect(map.landmarks.some((landmark) => landmark.id === id)).toBe(true);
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
      expect.arrayContaining([
        "Centre Històric",
        "La Ribera",
        "Gardeny",
        "Cappont",
        "Pardinyes",
      ]),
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
  it("places land items without overlaps beside roads; street furniture sits in a park or next to a street", () => {
    const placed: PlacedItem[] = [];
    for (const item of map.initialItems) {
      const definition = catalog.find((entry) => entry.id === item.itemId)!;
      expect(definition).toBeDefined();
      if (definition.placement === "sidewalk") {
        // In a park it stays; on land next to a street the engine moves it to the sidewalk.
        const inPark = tileAt(map, item.cell) === "park";
        expect(inPark || hasFrontage(map.initialRoads, item.cell, map)).toBe(true);
        continue;
      }
      expect(canPlaceItem(map, map.initialRoads, placed, item.cell, definition, catalog)).toBe(true);
      placed.push(item);
    }
  });
});
