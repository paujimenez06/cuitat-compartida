import { describe, expect, it } from "vitest";
import { COLECTIVOS } from "../core/contracts";
import { getEconomy } from "../engine";
import {
  applyAssemblyOutcome,
  canNegotiate,
  decideOutcome,
  type AssemblyVote,
} from "./assembly";
import { testConflict, testEngine } from "./test-support";

const votes = (...stances: Array<AssemblyVote["stance"]>): AssemblyVote[] =>
  ["montse", "jordi", "pau"].map((protagonistId, i) => ({ protagonistId, stance: stances[i] }));

function setup() {
  const engine = testEngine();
  const conflict = testConflict(engine);
  engine.state.activeConflicts.push(conflict);
  return { engine, conflict, state: engine.state };
}
const memoryTotal = (engine: ReturnType<typeof testEngine>, id: string): number =>
  engine.state.protagonists.find((p) => p.id === id)!.memory.reduce((sum, m) => sum + m.modifier, 0);

describe("assembly outcome rules (GDD 11.3)", () => {
  it("decides consensus, majority and no agreement from stances", () => {
    expect(decideOutcome(votes("accepta", "accepta", "accepta"))).toBe("consens");
    expect(decideOutcome(votes("accepta", "accepta", "rebutja"))).toBe("majoria");
    expect(decideOutcome(votes("accepta", "negocia", "rebutja"))).toBe("sense_acord");
    expect(decideOutcome([])).toBe("sense_acord");
  });

  it("allows negotiation only while someone negotiates and rounds remain", () => {
    expect(canNegotiate(votes("accepta", "negocia", "accepta"), 1)).toBe(true);
    expect(canNegotiate(votes("accepta", "negocia", "accepta"), 2)).toBe(false);
    expect(canNegotiate(votes("accepta", "accepta", "rebutja"), 1)).toBe(false);
  });

  it("consensus rewards participants, adds +3 to every group and resolves the conflict", () => {
    const { engine, conflict, state } = setup();
    const resolution = applyAssemblyOutcome(state, conflict, "consens",
      votes("accepta", "accepta", "accepta"), "Hora de silenci a les 23 h", null);
    expect(resolution.resolved).toBe(true);
    for (const id of ["montse", "jordi", "pau"]) {
      expect(memoryTotal(engine, id)).toBeGreaterThanOrEqual(8);
      expect(memoryTotal(engine, id)).toBeLessThanOrEqual(15);
    }
    for (const id of COLECTIVOS) expect(state.groupModifiers[id]).toBe(3);
    expect(state.activeConflicts.find((c) => c.id === conflict.id)).toBeUndefined();
    expect(state.decisions.at(-1)?.impacts.length).toBeGreaterThan(0);
  });

  it("majority gives +5 to who accepts and −5 to who rejects", () => {
    const { engine, conflict, state } = setup();
    applyAssemblyOutcome(state, conflict, "majoria", votes("accepta", "rebutja", "accepta"), "Proposta", null);
    expect(memoryTotal(engine, "montse")).toBe(5);
    expect(memoryTotal(engine, "jordi")).toBe(-5);
    expect(memoryTotal(engine, "pau")).toBe(5);
  });

  it("no agreement costs −5 to participants and keeps the conflict active", () => {
    const { engine, conflict, state } = setup();
    const resolution = applyAssemblyOutcome(state, conflict, "sense_acord", votes("rebutja", "negocia", "rebutja"), null, null);
    expect(resolution.resolved).toBe(false);
    for (const id of ["montse", "jordi", "pau"]) expect(memoryTotal(engine, id)).toBe(-5);
    expect(state.activeConflicts.some((c) => c.id === conflict.id)).toBe(true);
  });

  it("halves income for the following period and the reduction expires", () => {
    const { engine, conflict, state } = setup();
    const before = getEconomy(state).income;
    applyAssemblyOutcome(state, conflict, "consens", votes("accepta", "accepta", "accepta"), "Proposta", null);
    expect(state.incomeModifiers).toHaveLength(1);
    expect(state.incomeModifiers[0].ratio).toBe(0.5);
    engine.refreshHappiness(true);
    const during = getEconomy(state).income;
    expect(during).toBeLessThan(before);
    state.time.day += 2;
    getEconomy(state);
    expect(state.incomeModifiers).toHaveLength(0);
  });

  it("applies AI layer effects only when there is an agreement", () => {
    const { conflict, state } = setup();
    const ai = { summary: "", impacts: [], headline: null, resolved: true,
      layerEffects: [{ layer: "noise" as const, center: conflict.cell, radius: 3, delta: -10, periods: ["nit" as const] }] };
    const agreed = applyAssemblyOutcome(state, conflict, "consens", votes("accepta", "accepta", "accepta"), "Silenci", ai);
    expect(agreed.layerEffects).toHaveLength(1);
    const other = setup();
    const failed = applyAssemblyOutcome(other.state, other.conflict, "sense_acord", votes("rebutja", "rebutja", "rebutja"), "Silenci", ai);
    expect(failed.layerEffects).toHaveLength(0);
  });
});
