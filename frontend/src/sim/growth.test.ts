import { COMMERCIAL_JOBS, WORK_JOBS } from "./constants";
import { describe, expect, it } from "vitest";
import { growthTick, resetGrowth } from "./growth";
import { paintZones } from "./zones";
import { fixture, building } from "./test-fixtures";

function growingTown() {
  const value = fixture();
  value.state.buildings = [
    building("existing-home", "residential", 50),
    building("existing-bar", "commercial", 0, 3),
  ];
  value.state.randomSeed = 2026;
  value.state.happiness.general = 60;
  value.state.roads = Array.from({ length: 8 }, (_, x) => ({
    cell: { x: x + 1, y: 3 },
    type: "carrer" as const,
    bikeLane: false,
  }));
  for (const road of value.state.roads)
    value.map.tiles[3 * value.map.width + road.cell.x] = "road";
  return value;
}
function satisfiedTown() {
  const value = fixture();
  value.state.buildings = [
    {
      ...building("home", "residential", 5),
      satisfaction: 71,
      cell: { x: 3, y: 3 },
    },
    building("employment", "work", 0, 1000),
  ];
  value.config.balance.time.daySeconds = 10;
  // Task 020 land rules are tested separately: here a school is nearby and any land value is enough.
  value.config.balance.land.levelUp.density2 = 0;
  value.config.balance.land.levelUp.density3 = 0;
  value.state.items.push({ uid: "school-1", itemId: "school", cell: { x: 5, y: 4 } });
  return value;
}

describe("growth clock and deterministic placement", () => {
  it("keeps fractional frame accumulation equivalent to one long advance", () => {
    const a = growingTown(),
      b = growingTown();
    for (const value of [a, b]) {
      paintZones(
        value.state,
        value.map,
        [
          { x: 2, y: 2 },
          { x: 3, y: 2 },
        ],
        "residential",
        value.config,
      );
      paintZones(
        value.state,
        value.map,
        [
          { x: 4, y: 2 },
          { x: 5, y: 2 },
          { x: 6, y: 2 },
        ],
        "work",
        value.config,
      );
    }
    growthTick(a.state, a.map, 40, a.config);
    for (let frame = 0; frame < 2400; frame++)
      growthTick(b.state, b.map, 1 / 60, b.config);
    expect(a.state).toEqual(b.state);
  });
  it("waits for four game seconds, then builds only each painted zone type", () => {
    const { state, map, config } = growingTown();
    paintZones(
      state,
      map,
      [
        { x: 2, y: 2 },
        { x: 3, y: 2 },
      ],
      "residential",
      config,
    );
    paintZones(state, map, [{ x: 4, y: 2 }], "commercial", config);
    paintZones(state, map, [{ x: 5, y: 2 }], "work", config);
    expect(growthTick(state, map, 3.9, config).created).toEqual([]);
    const result = growthTick(state, map, 0.1, config);
    expect(result.created).toHaveLength(3);
    expect(result.created.map((b) => b.zone)).toEqual([
      "residential",
      "commercial",
      "work",
    ]);
    for (const b of result.created) {
      expect(
        state.zones.some(
          (zone) =>
            zone.type === b.zone &&
            zone.cell.x === b.cell.x &&
            zone.cell.y === b.cell.y,
        ),
      ).toBe(true);
      expect(b.density).toBe(1);
      expect(b.satisfaction).toBe(60);
      expect(b.occupancy).toBeGreaterThan(0.55);
      expect(b.occupancy).toBeLessThanOrEqual(1);
    }
    expect(result.created[0].residents).toBeGreaterThanOrEqual(4);
    expect(result.created[0].residents).toBeLessThanOrEqual(6);
    expect(result.created[1].jobs).toBe(COMMERCIAL_JOBS);
    expect(result.created[2].jobs).toBe(WORK_JOBS);
  });
  it("skips obstructed, inaccessible or non-grass plots even if previously painted", () => {
    const { state, map, config } = growingTown();
    state.zones = [
      { cell: { x: 2, y: 2 }, type: "work" },
      { cell: { x: 3, y: 2 }, type: "work" },
      { cell: { x: 4, y: 2 }, type: "work" },
      { cell: { x: 11, y: 7 }, type: "work" },
    ];
    state.items.push({ uid: "tree", itemId: "tree", cell: { x: 2, y: 2 } });
    map.tiles[2 * map.width + 3] = "hill";
    state.buildings.push({
      ...building("occupied", "residential", 4),
      cell: { x: 4, y: 2 },
    });
    expect(growthTick(state, map, 4, config).created).toEqual([]);
  });
  it("prefers road distance then the initial town centre and caps construction at three per type", () => {
    const { state, map, config } = growingTown();
    map.initialBuildings = [
      { ...building("centre", "residential", 5), cell: { x: 4, y: 3 } },
    ];
    paintZones(
      state,
      map,
      [
        { x: 8, y: 1 },
        { x: 2, y: 2 },
        { x: 3, y: 2 },
        { x: 4, y: 2 },
        { x: 5, y: 2 },
      ],
      "work",
      config,
    );
    const result = growthTick(state, map, 4, config);
    expect(result.created.map((b) => b.cell)).toEqual([
      { x: 4, y: 2 },
      { x: 3, y: 2 },
      { x: 5, y: 2 },
    ]);
  });
  it("produces identical cities, stable UIDs and seeds for a large advance or many short advances", () => {
    const a = growingTown(),
      b = growingTown();
    for (const value of [a, b]) {
      for (const [row, type] of [
        [1, "residential"],
        [2, "commercial"],
        [4, "work"],
      ] as const) {
        paintZones(
          value.state,
          value.map,
          Array.from({ length: 8 }, (_, i) => ({ x: i + 1, y: row })),
          type,
          value.config,
        );
      }
    }
    growthTick(a.state, a.map, 40, a.config);
    for (let i = 0; i < 80; i++) growthTick(b.state, b.map, 0.5, b.config);
    expect(a.state).toEqual(b.state);
    expect(new Set(a.state.buildings.map((b) => b.uid)).size).toBe(
      a.state.buildings.length,
    );
    expect(a.state.randomSeed).not.toBe(2026);
  });
  it("does not consume seeds or mutate state for zero/invalid time or unzoned cities", () => {
    const { state, map, config } = growingTown(),
      before = structuredClone(state);
    for (const seconds of [0, -1, NaN, Infinity, 20])
      growthTick(state, map, seconds, config);
    expect(state).toEqual(before);
    resetGrowth(state);
  });
});

describe("residential lifecycle", () => {
  it("restores the same base capacity when a density-three building is reoccupied", () => {
    const { state, map, config } = satisfiedTown();
    growthTick(state, map, 20, config);
    state.buildings[0].satisfaction = 24;
    growthTick(state, map, 20, config);
    expect(state.buildings[0].residents).toBe(0);
    state.buildings[0].satisfaction = 50;
    growthTick(state, map, 4, config);
    expect([state.buildings[0].density, state.buildings[0].residents]).toEqual([
      3, 15,
    ]);
  });
  it("requires a full happy day for each density level, multiplying from the base capacity", () => {
    const { state, map, config } = satisfiedTown();
    growthTick(state, map, 9.9, config);
    expect(state.buildings[0].density).toBe(1);
    const first = growthTick(state, map, 0.1, config);
    expect(first.densified.map((b) => [b.density, b.residents])).toEqual([
      [2, 10],
    ]);
    growthTick(state, map, 10, config);
    expect([state.buildings[0].density, state.buildings[0].residents]).toEqual([
      3, 15,
    ]);
    expect(first.densified[0].density).toBe(2); // Results are transition snapshots.
  });
  it("preserves lifecycle timing across frame partitions and isolates different games", () => {
    const a = satisfiedTown(),
      b = satisfiedTown();
    growthTick(a.state, a.map, 20, a.config);
    for (let i = 0; i < 40; i++) growthTick(b.state, b.map, 0.5, b.config);
    expect(a.state).toEqual(b.state);
    expect(a.state.buildings[0].density).toBe(3);
  });
  it("resets uninterrupted happiness when satisfaction falls to 70", () => {
    const { state, map, config } = satisfiedTown();
    growthTick(state, map, 9, config);
    state.buildings[0].satisfaction = 70;
    growthTick(state, map, 1, config);
    state.buildings[0].satisfaction = 71;
    growthTick(state, map, 9, config);
    expect(state.buildings[0].density).toBe(1);
    growthTick(state, map, 1, config);
    expect(state.buildings[0].density).toBe(2);
  });
  it("requires residential demand above 60 before densification", () => {
    const { state, map, config } = satisfiedTown();
    state.buildings[1].jobs = 0;
    growthTick(state, map, 20, config);
    expect(state.buildings[0].density).toBe(1);
  });
  it("empties only after two low-satisfaction days, retains the building, and can recover", () => {
    const { state, map, config } = satisfiedTown();
    state.buildings[0].satisfaction = 24;
    growthTick(state, map, 19.9, config);
    expect(state.buildings[0].residents).toBe(5);
    const change = growthTick(state, map, 0.1, config);
    expect(change.emptied.map((b) => [b.residents, b.occupancy])).toEqual([
      [0, 0],
    ]);
    expect(state.buildings).toHaveLength(2);
    state.buildings[0].satisfaction = 50;
    const recovery = growthTick(state, map, 4, config);
    expect(recovery.reoccupied).toHaveLength(1);
    expect(state.buildings[0].residents).toBe(5);
  });
  it("resets the abandonment timer at the exact threshold and leaves nonresidential buildings alone", () => {
    const { state, map, config } = satisfiedTown();
    const home = state.buildings[0];
    home.satisfaction = 24;
    state.buildings[1].satisfaction = 0;
    growthTick(state, map, 19, config);
    home.satisfaction = 25;
    growthTick(state, map, 1, config);
    home.satisfaction = 24;
    growthTick(state, map, 19, config);
    expect(home.residents).toBe(5);
    expect(state.buildings[1].occupancy).toBe(1);
    growthTick(state, map, 1, config);
    expect(home.residents).toBe(0);
  });
});
