import { describe, expect, it } from "vitest";
import type { MapData, Road } from "../core/contracts";
import { DECK_BASE, GROUND_BASE, elevationAt, roadElevations } from "./elevation";

/** 9 × 3 map with a river in columns 4 and 5. */
function map(): MapData {
  const width = 9, height = 3;
  const tiles = Array.from({ length: width * height }, (_, i) => ((i % width) === 4 || (i % width) === 5 ? "water" : "grass"));
  return { width, height, tiles } as unknown as MapData;
}
const road = (x: number, y = 1): Road => ({ cell: { x, y }, type: "carrer" }) as Road;

describe("bridge ramps", () => {
  it("climbs over two straight cells before the bridge and comes down after it", () => {
    const roads = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((x) => road(x));
    const e = roadElevations(map(), roads);
    expect(e.get("4,1")).toEqual({ kind: "flat", base: DECK_BASE });
    expect(e.get("3,1")).toMatchObject({ kind: "ramp", dx: 1, high: DECK_BASE });
    expect(e.get("2,1")).toMatchObject({ kind: "ramp", dx: 1, low: GROUND_BASE });
    expect(e.get("6,1")).toMatchObject({ kind: "ramp", dx: -1, high: DECK_BASE });
    expect(e.get("0,1")).toEqual({ kind: "flat", base: GROUND_BASE });
  });

  it("uses one steeper cell when the street behind is short", () => {
    const e = roadElevations(map(), [road(3), road(4), road(5)]);
    expect(e.get("3,1")).toEqual({ kind: "ramp", dx: 1, dy: 0, low: GROUND_BASE, high: DECK_BASE });
  });

  it("raises a junction at the bridge end instead of tilting it", () => {
    const roads = [road(3, 0), road(3), road(3, 2), road(4)];
    const e = roadElevations(map(), roads);
    expect(e.get("3,1")).toEqual({ kind: "flat", base: DECK_BASE });
    expect(e.get("3,0")).toMatchObject({ kind: "ramp", dy: 1 });
  });

  it("agents follow the slope smoothly", () => {
    const e = roadElevations(map(), [road(3), road(4), road(5)]);
    expect(elevationAt(e, 2.4, 1)).toBeCloseTo(GROUND_BASE);
    expect(elevationAt(e, 3, 1)).toBeCloseTo((GROUND_BASE + DECK_BASE) / 2);
    expect(elevationAt(e, 3.49, 1)).toBeCloseTo(DECK_BASE, 1);
    expect(elevationAt(e, 4, 1)).toBe(DECK_BASE);
  });
});
