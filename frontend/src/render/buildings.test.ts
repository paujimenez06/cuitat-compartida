import { describe, expect, it } from "vitest";
import type { Building, MapData, PlacedItem, Road } from "../core/contracts";
import { variantFromUid } from "../engine/city";
import {
  archetypeFor, buildingParts, facingOf, heightOf, paletteFor, singleBuildingParts, variantOf, roofColorFor,
} from "./buildings";
import { itemParts } from "./models";
import { worldX, worldZ } from "./terrain";

const map: MapData = {
  width: 20, height: 20, tiles: new Array(400).fill("grass"), initialRoads: [], initialBuildings: [],
  initialItems: [], landmarks: [], riverPath: [],
  districts: [
    { id: "centre_historic", name: "Centre", bank: "a", cells: [{ x: 1, y: 1 }] },
    { id: "pardinyes", name: "Pardinyes", bank: "a", cells: [{ x: 5, y: 5 }] },
  ],
};
const road = (x: number, y: number, type: Road["type"] = "carrer"): Road => ({ cell: { x, y }, type, bikeLane: false });
const building = (over: Partial<Building> = {}): Building => ({
  uid: "b-1", cell: { x: 5, y: 5 }, zone: "residential", density: 1, residents: 5, jobs: 0, occupancy: 1, satisfaction: 60, ...over,
});

describe("archetypes (task 013)", () => {
  it("maps every zone and level to its own archetype", () => {
    const all = (["residential", "commercial", "work"] as const).flatMap((zone) =>
      ([1, 2, 3] as const).map((density) => archetypeFor(zone, density)));
    expect(all).toEqual(["house", "terraced", "apartments", "shop", "shop_flats", "commercial", "workshop", "factory", "office"]);
    expect(new Set(all).size).toBe(9);
    // Higher levels are taller.
    expect(heightOf("apartments")).toBeGreaterThan(heightOf("terraced"));
    expect(heightOf("terraced")).toBeGreaterThan(heightOf("house"));
    expect(heightOf("office")).toBeGreaterThan(heightOf("workshop"));
  });

  it("variant is stable and equal to the engine's hash when missing", () => {
    expect(variantOf({ uid: "sim-residential-3-4-abc" })).toBe(variantFromUid("sim-residential-3-4-abc"));
    expect(variantOf({ uid: "x", variant: 42 })).toBe(42);
    const a = singleBuildingParts(map, building(), []);
    const b = singleBuildingParts(map, building(), []);
    expect(a).toEqual(b);
  });

  it("two buildings with different variants do not look the same", () => {
    const looks = new Set(
      Array.from({ length: 12 }, (_, i) => JSON.stringify(singleBuildingParts(map, building({ uid: `b-${i}`, variant: undefined }), [])
        .map((part) => [part.shape, part.color, part.sy.toFixed(2)]))),
    );
    expect(looks.size).toBeGreaterThan(4);
  });

  it("infers the façade from the best neighbouring street", () => {
    expect(facingOf(building({ cell: { x: 5, y: 5 } }), [road(5, 4), road(6, 5, "avinguda")])).toBe("e");
    expect(facingOf(building({ cell: { x: 5, y: 5 } }), [road(5, 4)])).toBe("n");
    expect(facingOf(building({ facing: "w" }), [road(5, 4)])).toBe("w");
    expect(facingOf(building(), [])).toBe("s");
  });

  it("rotates the front (door) towards the street", () => {
    const front = (facing: Building["facing"]) => {
      const parts = singleBuildingParts(map, building({ facing }), []);
      const door = parts.find((part) => part.color === 0x6b4f3a)!; // house door
      return { dx: door.x - worldX(map, 5), dz: door.z - worldZ(map, 5) };
    };
    expect(front("s").dz).toBeGreaterThan(0.3);
    expect(front("n").dz).toBeLessThan(-0.3);
    expect(front("e").dx).toBeGreaterThan(0.3);
    expect(front("w").dx).toBeLessThan(-0.3);
  });

  it("uses old-town colours in the Centre Històric and modern ones elsewhere", () => {
    expect(paletteFor(map, { x: 1, y: 1 })).toBe("historic");
    expect(paletteFor(map, { x: 5, y: 5 })).toBe("modern");
  });

  it("empty buildings have no lit windows", () => {
    const lit = singleBuildingParts(map, building(), []);
    const empty = singleBuildingParts(map, building({ residents: 0, occupancy: 0 }), []);
    expect(lit.some((part) => part.surface === "window")).toBe(true);
    expect(empty.some((part) => part.surface === "window")).toBe(false);
  });

  it("a level-up grows from 25 % inside scaffolding", () => {
    const plain = buildingParts(map, [building({ density: 2 })]);
    const rising = buildingParts(map, [building({ density: 2 })], [], new Map([["b-1", 0]]));
    const top = (parts: typeof plain) => Math.max(...parts.filter((part) => part.color !== 0xb08a55).map((part) => part.y + part.sy / 2));
    expect(rising.length).toBeGreaterThan(plain.length); // scaffolding
    expect(top(rising)).toBeLessThan(top(plain));
  });

  it("generates 400 buildings quickly", () => {
    const many = Array.from({ length: 400 }, (_, i) => building({
      uid: `b-${i}`, cell: { x: i % 20, y: Math.floor(i / 20) },
      zone: (["residential", "commercial", "work"] as const)[i % 3], density: ((i % 9) % 3 + 1) as 1 | 2 | 3,
    }));
    buildingParts(map, many);
    const start = performance.now();
    for (let i = 0; i < 5; i++) buildingParts(map, many);
    const ms = (performance.now() - start) / 5;
    console.info(`buildingParts: 400 buildings in ${ms.toFixed(2)} ms`);
    expect(ms).toBeLessThan(30);
  });
});

describe("street furniture on the sidewalk (task 013)", () => {
  it("places it at the edge of its side, small, and keeps land items centred", () => {
    const cx = worldX(map, 5), cz = worldZ(map, 5);
    const at = (item: PlacedItem) => {
      const parts = itemParts(map, [item]);
      const mx = parts.reduce((s, p) => s + p.x, 0) / parts.length - cx;
      const mz = parts.reduce((s, p) => s + p.z, 0) / parts.length - cz;
      return { mx, mz, height: Math.max(...parts.map((p) => p.y + p.sy / 2)) };
    };
    const south = at({ uid: "a", itemId: "bin", cell: { x: 5, y: 5 }, side: "s" });
    const north = at({ uid: "b", itemId: "bin", cell: { x: 5, y: 5 }, side: "n" });
    const east = at({ uid: "c", itemId: "bin", cell: { x: 5, y: 5 }, side: "e" });
    const centred = at({ uid: "d", itemId: "bin", cell: { x: 5, y: 5 } });
    expect(south.mz).toBeGreaterThan(0.3);
    expect(north.mz).toBeLessThan(-0.3);
    expect(east.mx).toBeGreaterThan(0.3);
    expect(Math.abs(centred.mx) + Math.abs(centred.mz)).toBeLessThan(0.05);
    expect(south.height).toBeLessThan(centred.height);
  });
  it("streetlights lean their arm and light pool over the road", () => {
    const parts = itemParts(map, [{ uid: "l", itemId: "streetlight", cell: { x: 5, y: 5 }, side: "s" }]);
    const pole = parts.find((p) => p.shape === "cylinder")!;
    const glow = parts.find((p) => p.surface === "glow")!;
    expect(glow.z).toBeLessThan(pole.z); // the pool is towards the road centre (north of a south kerb)
  });
});


describe("zone roof families (task 028)", () => {
  it("keeps three disjoint colour families while preserving district and variant choices", () => {
    const families = (["residential", "commercial", "work"] as const).map(zone => new Set(
      (["historic", "modern"] as const).flatMap(palette =>
        [0, 2048, 4096].map(variant => roofColorFor(zone, palette, variant)))));
    for (const family of families) expect(family.size).toBe(6);
    for (let i = 0; i < families.length; i++) for (let j = i + 1; j < families.length; j++)
      expect([...families[i]].some(color => families[j].has(color))).toBe(false);
  });

  it("renders the selected roof in every zone and density, with flat commercial roofs and broad awnings", () => {
    for (const zone of ["residential", "commercial", "work"] as const)
      for (const density of [1, 2, 3] as const)
        for (const cell of [{ x: 1, y: 1 }, { x: 5, y: 5 }]) {
          const b = building({ zone, density, cell, variant: 2048, facing: "s" });
          const parts = singleBuildingParts(map, b, []);
          const roof = parts.filter(part => part.color === roofColorFor(zone, paletteFor(map, cell), 2048));
          expect(roof.length).toBeGreaterThan(0);
          expect(roof.every(part => part.y > 0.8)).toBe(true);
          if (zone === "commercial") {
            expect(parts.some(part => part.shape === "roof")).toBe(false);
            expect(parts.some(part => part.z - worldZ(map, cell.y) > 0.5 && part.sx > 0.8 && part.sz >= 0.48)).toBe(true);
          }
        }
  });
});
