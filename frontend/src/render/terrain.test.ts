import { describe, expect, it } from "vitest";
import type { MapData } from "../core/contracts";
import { map as lleida } from "../config";
import { occupancyKey, orchardFields } from "./terrain";

const emptyMap = (): MapData => ({
  width: 40, height: 32, tiles: Array(40 * 32).fill("grass"), districts: [],
  initialRoads: [], initialBuildings: [], initialItems: [], landmarks: [], riverPath: [],
});
const fieldCells = (map: MapData): Set<number> => new Set(orchardFields(map).flatMap(field =>
  Array.from({ length: field.width * field.height }, (_, i) =>
    (field.y + Math.floor(i / field.width)) * map.width + field.x + i % field.width)));

describe("procedural horta (task 028)", () => {
  it("is deterministic across cloned maps, with all crops and both row directions", () => {
    const fields = orchardFields(lleida);
    expect(fields.length).toBeGreaterThan(30);
    expect(orchardFields(structuredClone(lleida))).toEqual(fields);
    expect(new Set(fields.map(field => field.crop)).size).toBe(5);
    expect(new Set(fields.map(field => field.vertical)).size).toBe(2);
  });

  it("never paints water, parks, hills, streets, buildings or inhabited district cells", () => {
    const covered = fieldCells(lleida);
    const inhabited = lleida.districts.filter(district => district.cells.some(cell =>
      lleida.initialBuildings.some(building => building.cell.x === cell.x && building.cell.y === cell.y)));
    for (const index of covered) expect(lleida.tiles[index]).toBe("grass");
    for (const district of inhabited) for (const cell of district.cells)
      expect(covered.has(cell.y * lleida.width + cell.x)).toBe(false);
    for (const { cell } of [...lleida.initialRoads, ...lleida.initialBuildings, ...lleida.initialItems])
      expect(covered.has(cell.y * lleida.width + cell.x)).toBe(false);
  });

  it("derives the nucleus from data on a different map, leaving uninhabited districts rural", () => {
    const map = emptyMap();
    const cell = { x: 26, y: 18 };
    map.initialBuildings = [{ ...lleida.initialBuildings[0], cell }];
    map.districts = [
      { id: "different-town", name: "Poble", bank: "a", cells: Array.from({ length: 100 }, (_, i) => ({ x: 20 + i % 10, y: 12 + Math.floor(i / 10) })) },
      { id: "rural", name: "Horta", bank: "a", cells: [{ x: 1, y: 1 }] },
    ];
    const covered = fieldCells(map);
    for (const c of map.districts[0].cells) expect(covered.has(c.y * map.width + c.x)).toBe(false);
    expect(covered.has(1 * map.width + 1)).toBe(true);
    // Initial objects are protected even on grass tiles outside the district data.
    map.districts = [];
    map.initialRoads = [{ cell: { x: 5, y: 5 }, type: "carrer", bikeLane: false }];
    map.initialItems = [{ uid: "park", itemId: "small_park", cell: { x: 15, y: 15 } }];
    map.landmarks = [{ id: "castle", name: "Castell", cell: { x: 30, y: 24 }, size: { width: 4, height: 3 } }];
    for (const [x, y, tile] of [[1, 1, "water"], [11, 1, "park"], [21, 1, "road"], [31, 1, "building"], [1, 9, "hill"]] as const)
      map.tiles[y * map.width + x] = tile;
    const safe = fieldCells(map);
    for (const [x, y] of [[1, 1], [11, 1], [21, 1], [31, 1], [1, 9], [5, 5], [15, 15], [26, 18], [33, 26]])
      expect(safe.has(y * map.width + x)).toBe(false);
    expect(safe.size).toBeGreaterThan(0);
  });

  it("keeps complete field footprints inside maps whose dimensions are not multiples of five/four", () => {
    const map = { ...emptyMap(), width: 13, height: 11, tiles: Array(13 * 11).fill("grass") };
    for (const f of orchardFields(map)) {
      expect(f.x + f.width).toBeLessThanOrEqual(map.width);
      expect(f.y + f.height).toBeLessThanOrEqual(map.height);
    }
  });
});


describe("horta occupation updates (task 028 review)", () => {
  it("excludes current roads, zones and buildings with a one-cell verge, then restores cleared land", () => {
    const map = emptyMap();
    const occupied = [{ x: 12, y: 10 }, { x: 27, y: 22 }, { x: 7, y: 26 }];
    const fields = orchardFields(map, occupied);
    expect(fields.length).toBeLessThan(orchardFields(map).length);
    for (const field of fields) for (const cell of occupied)
      expect(cell.x >= field.x - 1 && cell.x <= field.x + field.width
        && cell.y >= field.y - 1 && cell.y <= field.y + field.height).toBe(false);
    expect(orchardFields(map, [])).toEqual(orchardFields(map));
    expect(orchardFields(map, structuredClone(occupied))).toEqual(fields);
  });
});

describe("terrain repaint signature (task 028, supervisor)", () => {
  it("ignores order and repeats, and changes only when the occupied cells change", () => {
    const a = occupancyKey([{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 1, y: 2 }], 96);
    expect(occupancyKey([{ x: 3, y: 4 }, { x: 1, y: 2 }], 96)).toBe(a);
    expect(occupancyKey([{ x: 3, y: 4 }, { x: 1, y: 2 }, { x: 5, y: 5 }], 96)).not.toBe(a);
    expect(occupancyKey([], 96)).toBe("");
  });
});
