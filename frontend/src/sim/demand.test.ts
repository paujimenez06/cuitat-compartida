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
    expect(demand).toEqual({ residential: 60, commercial: 100, work: 100 });
  });
  it("has 50 equilibrium at balanced workers, jobs and shops", () => {
    const { state } = fixture();
    state.milestone = "vila";
    state.happiness.general = 50;
    state.buildings = [
      building("home", "residential", 100),
      building("jobs", "work", 0, 50),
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
    expect(computeDemand(state)).toEqual({
      residential: 25,
      commercial: 100,
      work: 100,
    });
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
  it("limits the starter exception to the first 50 residents in Poble", () => {
    const { state } = fixture();
    state.happiness.general = 60;
    state.buildings = [
      building("home", "residential", 50),
      building("shop", "commercial", 0, 3),
    ];
    state.milestone = "vila";
    expect(computeDemand(state).residential).toBeCloseTo(11);
    state.milestone = "poble";
    state.buildings[0].residents = 51;
    expect(computeDemand(state).residential).toBeLessThan(50);
  });
});
