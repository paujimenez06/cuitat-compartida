import { describe, expect, it } from "vitest";
import type { CatalogItem } from "../core/contracts";
import { fixture, building } from "./test-fixtures";
import { paintZones, planZonePaint, unpaintZones } from "./zones";

describe("zone painting", () => {
  it("paints only grass that touches a street (no second row, no diagonals), deduplicating cells", () => {
    const { state, map, config } = fixture(); // street along row 3
    map.tiles[2 * map.width + 2] = "park";
    map.tiles[4 * map.width + 3] = "water";
    map.tiles[4 * map.width + 1] = "hill";
    const cells = [
      { x: 3, y: 2 }, // touches the street
      { x: 4, y: 2 },
      { x: 4, y: 2 }, // duplicate
      { x: 5, y: 1 }, // second row: no
      { x: 2, y: 2 }, // park: no
      { x: 3, y: 4 }, // water: no
      { x: 1, y: 4 }, // hill: no
      { x: 2, y: 3 }, // the street itself: no
      { x: -1, y: 2 }, // outside
    ];
    expect(paintZones(state, map, cells, "residential", config).map((zone) => zone.cell)).toEqual([
      { x: 3, y: 2 },
      { x: 4, y: 2 },
    ]);
    expect(state.decisions).toHaveLength(1);
    expect(state.decisions[0].kind).toBe("paintZone");
  });
  it("only counts orthogonal streets, not bridges", async () => {
    const { state, map, config } = fixture();
    const { hasFrontage } = await import("../engine/grid");
    expect(hasFrontage(state.roads, { x: 3, y: 1 }, map)).toBe(false); // second row
    state.roads = [{ cell: { x: 5, y: 5 }, type: "carrer", bikeLane: false }];
    expect(hasFrontage(state.roads, { x: 6, y: 6 }, map)).toBe(false); // diagonal
    expect(hasFrontage(state.roads, { x: 5, y: 6 }, map)).toBe(true);
    map.tiles[5 * map.width + 5] = "water"; // now it is a bridge
    expect(hasFrontage(state.roads, { x: 5, y: 6 }, map)).toBe(false);
    expect(paintZones(state, map, [{ x: 5, y: 6 }], "residential", config)).toEqual([]);
  });
  it("zoneCellsAlongRoad paints both sidewalks of the dragged street", async () => {
    const { state } = fixture();
    const { zoneCellsAlongRoad } = await import("./zones");
    const cells = zoneCellsAlongRoad(state, [{ x: 4, y: 3 }, { x: 5, y: 3 }]);
    expect(cells).toEqual(expect.arrayContaining([
      { x: 4, y: 2 }, { x: 4, y: 4 }, { x: 5, y: 2 }, { x: 5, y: 4 },
    ]));
    expect(cells).toHaveLength(4);
  });
  it("checks state road/building occupancy and the entire footprint of items", () => {
    const { state, map, config } = fixture();
    state.roads.push({ cell: { x: 4, y: 3 }, type: "carrer", bikeLane: false });
    state.buildings.push({
      ...building("home", "residential", 5),
      cell: { x: 3, y: 3 },
    });
    state.items.push({
      uid: "park",
      itemId: "small_park",
      cell: { x: 2, y: 4 },
    });
    expect(
      paintZones(
        state,
        map,
        [
          { x: 4, y: 3 },
          { x: 3, y: 3 },
          { x: 3, y: 4 },
        ],
        "work",
        config,
      ),
    ).toEqual([]);
    expect(state.decisions).toEqual([]);
  });
  it("charges only new cells, repaints free of charge, and leaves failed transactions atomic", () => {
    const { state, map, config } = fixture();
    config.catalog = config.catalog.map((item) =>
      item.category === "zones" ? { ...item, cost: 10 } : item,
    );
    state.money = 20;
    const cells = [
      { x: 3, y: 2 },
      { x: 4, y: 2 },
    ];
    expect(planZonePaint(state, map, cells, "residential", config).cost).toBe(
      20,
    );
    expect(state.zones).toEqual([]);
    expect(paintZones(state, map, cells, "residential", config)).toHaveLength(
      2,
    );
    expect(state.money).toBe(0);
    expect(paintZones(state, map, cells, "commercial", config)).toHaveLength(2);
    expect(state.money).toBe(0);
    const before = structuredClone(state);
    // A free repaint is also rolled back if the batch includes an unaffordable new cell.
    expect(
      paintZones(state, map, [...cells, { x: 6, y: 4 }], "work", config),
    ).toEqual([]);
    expect(state).toEqual(before);
  });
  it("ignores no-op repaints and does not rezone occupied buildings", () => {
    const { state, map, config } = fixture();
    paintZones(state, map, [{ x: 3, y: 2 }], "residential", config);
    const before = structuredClone(state);
    expect(
      paintZones(state, map, [{ x: 3, y: 2 }], "residential", config),
    ).toEqual([]);
    expect(state).toEqual(before);
    state.buildings.push({
      ...building("home", "residential", 4),
      cell: { x: 3, y: 2 },
    });
    expect(paintZones(state, map, [{ x: 3, y: 2 }], "work", config)).toEqual(
      [],
    );
    expect(state.zones[0].type).toBe("residential");
  });
  it("unpaints only vacant zones and records decisions without refunds", () => {
    const { state, map, config } = fixture();
    paintZones(
      state,
      map,
      [
        { x: 3, y: 2 },
        { x: 4, y: 2 },
      ],
      "residential",
      config,
    );
    state.buildings.push({
      ...building("home", "residential", 4),
      cell: { x: 3, y: 2 },
    });
    const money = state.money;
    expect(
      unpaintZones(state, [
        { x: 3, y: 2 },
        { x: 4, y: 2 },
      ]),
    ).toEqual([{ cell: { x: 4, y: 2 }, type: "residential" }]);
    expect(state.zones).toEqual([
      { cell: { x: 3, y: 2 }, type: "residential" },
    ]);
    expect(state.money).toBe(money);
    expect(state.decisions.map((record) => record.kind)).toEqual([
      "paintZone",
      "unpaintZone",
    ]);
  });
  it("does not accept absent or invalid catalog prices", () => {
    const { state, map, config } = fixture();
    config.catalog = [];
    expect(paintZones(state, map, [{ x: 3, y: 2 }], "work", config)).toEqual(
      [],
    );
    const invalid: CatalogItem = {
      ...fixture().config.catalog.find((item) => item.id === "work")!,
      cost: -1,
    };
    config.catalog = [invalid];
    expect(paintZones(state, map, [{ x: 3, y: 2 }], "work", config)).toEqual(
      [],
    );
  });
});
