import { RESIDENTIAL_JOB_WEIGHT, WORKER_RATIO } from "./constants";
import { describe, expect, it } from "vitest";
import { createGame } from "../engine/state";
import { map } from "../config";
import { computeDemand } from "./demand";
import { fixture, building } from "./test-fixtures";

describe("R/C/T demand", () => {
  it("starts the real 50-resident town with R and T above equilibrium", () => {
    const state = createGame(map),
      demand = computeDemand(state);
    expect(state.buildings.reduce((sum, b) => sum + b.residents, 0)).toBe(50);
    expect(demand).toEqual({ residential: 58, commercial: 100, work: 100 });
  });
  it("has 50 equilibrium at balanced workers, jobs and shops", () => {
    const { state } = fixture();
    state.milestone = "vila";
    state.happiness.general = 50;
    state.buildings = [
      building("home", "residential", 100),
      building("jobs", "work", 0, 100 * WORKER_RATIO),
      ...Array.from({ length: 4 }, (_, i) =>
        building(`shop-${i}`, "commercial"),
      ),
    ];
    expect(computeDemand(state)).toEqual({
      residential: 50,
      commercial: 50,
      work: 50,
    });
  });
  it("weights employment by occupancy and counts both types of workplace", () => {
    const { state } = fixture();
    state.milestone = "vila";
    state.happiness.general = 50;
    state.buildings = [
      building("home", "residential", 100),
      { ...building("office", "work", 0, 40), occupancy: 0.5 },
      { ...building("shop", "commercial", 0, 10), occupancy: 0.5 },
    ];
    // jobs = 40 × 0.5 + 10 × 0.5 = 25; workers = 100 × WORKER_RATIO
    const workers = 100 * WORKER_RATIO;
    const demand = computeDemand(state);
    expect(demand.residential).toBeCloseTo(50 + (RESIDENTIAL_JOB_WEIGHT * (25 - workers)) / workers);
    expect(demand.commercial).toBe(100);
    expect(demand.work).toBeCloseTo(Math.min(100, 50 + (100 * (workers - 25)) / workers));
  });
  it("clamps extreme results and handles an empty city without NaN", () => {
    const { state } = fixture();
    state.happiness.general = 50;
    expect(computeDemand(state)).toEqual({
      residential: 50,
      commercial: 50,
      work: 50,
    });
    state.buildings = [building("jobs", "work", 0, 1000)];
    expect(computeDemand(state)).toEqual({
      residential: 100,
      commercial: 50,
      work: 0,
    });
  });
  it("keeps the starter pull in Poble up to 200 residents only", () => {
    const { state } = fixture();
    state.happiness.general = 60;
    state.buildings = [
      building("home", "residential", 50),
      building("shop", "commercial", 0, 3),
    ];
    state.milestone = "vila";
    const workers = 50 * WORKER_RATIO;
    expect(computeDemand(state).residential).toBeCloseTo(50 + (RESIDENTIAL_JOB_WEIGHT * (3 - workers)) / workers + 0.5 * (60 - 50));
    state.milestone = "poble";
    state.buildings[0].residents = 51;
    expect(computeDemand(state).residential).toBe(58);
    state.buildings[0].residents = 201;
    expect(computeDemand(state).residential).toBeLessThan(50);
  });
});
