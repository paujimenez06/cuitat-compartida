import { afterEach, describe, expect, it } from "vitest";
import { applyImpacts, applyResolution } from "./effects";
import { testConflict, testEngine } from "./test-support";
import { computeTargets, protagonistModifier } from "../engine/satisfaction";
import { getEconomy } from "../engine/economy";

const engines: ReturnType<typeof testEngine>[] = [];
function setup() {
  const engine = testEngine();
  engines.push(engine);
  return engine;
}
afterEach(() => engines.splice(0).forEach((engine) => engine.dispose()));

describe("bounded civic effects", () => {
  it("clamps individual and accumulated group/protagonist effects at ±15", () => {
    const engine = setup(),
      state = engine.state,
      person = state.protagonists[0];
    for (let i = 0; i < 20; i++)
      applyImpacts(
        state,
        [
          {
            target: { kind: "colectivo", id: "gent_gran" },
            delta: 1000,
            memory: null,
          },
          {
            target: { kind: "protagonist", id: person.id },
            delta: 1000,
            memory: "Una decisió compartida.",
          },
        ],
        "test",
      );
    expect(state.groupModifiers.gent_gran).toBe(15);
    expect(person.memory).toHaveLength(10);
    expect(
      Math.abs(
        person.aiModifier +
          person.memory.reduce((sum, entry) => sum + entry.modifier, 0),
      ),
    ).toBeLessThanOrEqual(15);
    expect(protagonistModifier(person)).toBeLessThanOrEqual(15);
    expect(person.memory.every((entry) => entry.causeId === "test")).toBe(true);
    applyImpacts(
      state,
      [
        {
          target: { kind: "colectivo", id: "joves" },
          delta: -1000,
          memory: null,
        },
      ],
      "test",
    );
    expect(state.groupModifiers.joves).toBe(-15);
  });
  it("does not double-count aiModifier and safely ignores unknown/non-finite targets", () => {
    const engine = setup(),
      person = engine.state.protagonists[0];
    person.aiModifier = 14;
    const accepted = applyImpacts(
      engine.state,
      [
        {
          target: { kind: "protagonist", id: person.id },
          delta: 5,
          memory: "Record",
        },
        {
          target: { kind: "protagonist", id: "missing" },
          delta: 5,
          memory: null,
        },
        {
          target: { kind: "colectivo", id: "joves" },
          delta: NaN,
          memory: null,
        },
      ],
      "cause",
    );
    expect(accepted).toHaveLength(1);
    expect(accepted[0].delta).toBe(1);
    expect(protagonistModifier(person)).toBe(15);
    expect(person.memory[0].modifier).toBe(1);
  });
  it("adds group modifiers to target satisfaction, bounded to 0–100", () => {
    const engine = setup(),
      before = computeTargets(engine.map, engine.state);
    engine.state.groupModifiers.gent_gran = 12;
    const after = computeTargets(engine.map, engine.state);
    expect(after.byGroup.gent_gran).toBe(
      Math.min(100, before.byGroup.gent_gran + 12),
    );
    expect(after.byGroup.joves).toBe(before.byGroup.joves);
    engine.state.groupModifiers.gent_gran = -1000;
    expect(computeTargets(engine.map, engine.state).byGroup.gent_gran).toBe(0);
  });
  it("stores applied resolution/decision effects and removes an active conflict exactly once", () => {
    const engine = setup(),
      state = engine.state,
      conflict = testConflict(engine);
    state.activeConflicts.push(conflict);
    const proposed = {
      summary: "Acord de prova.",
      impacts: [
        {
          target: { kind: "colectivo" as const, id: "joves" as const },
          delta: 50,
          memory: null,
        },
      ],
      layerEffects: [
        {
          layer: "noise" as const,
          center: conflict.cell,
          radius: 100,
          delta: -100,
          periods: ["nit" as const],
        },
      ],
      headline: null,
      resolved: true,
    };
    const accepted = applyResolution(state, conflict, proposed);
    expect(state.activeConflicts).toEqual([]);
    expect(state.resolvedConflicts).toHaveLength(1);
    expect(accepted.impacts[0].delta).toBe(15);
    expect(accepted.layerEffects[0]).toMatchObject({ radius: 8, delta: -15 });
    expect(state.decisions.at(-1)?.impacts[0].delta).toBe(15);
    applyResolution(state, conflict, proposed);
    expect(state.resolvedConflicts).toHaveLength(1);
    expect(state.decisions).toHaveLength(1);
  });
  it("retains unresolved conflicts while recording their interim decision", () => {
    const engine = setup(),
      conflict = testConflict(engine);
    engine.state.activeConflicts.push(conflict);
    applyResolution(engine.state, conflict, {
      summary: "El diàleg continua.",
      impacts: [],
      layerEffects: [],
      headline: null,
      resolved: false,
    });
    expect(engine.state.activeConflicts).toHaveLength(1);
    expect(engine.state.decisions[0].summary).toBe("El diàleg continua.");
  });
});
describe("temporary income modifiers", () => {
  it("multiplies gross income, leaves maintenance intact and removes modifiers at their period/day deadline", () => {
    const engine = setup(),
      state = engine.state,
      base = getEconomy(state);
    state.incomeModifiers.push(
      { id: "assembly", ratio: 0.5, untilDay: 0, untilPeriod: "tarda" },
      { id: "second", ratio: 0.5, untilDay: 1, untilPeriod: "mati" },
    );
    const reduced = getEconomy(state);
    expect(reduced.income).toBeCloseTo(base.income * 0.25);
    expect(reduced.maintenance).toBe(base.maintenance);
    state.time.period = "tarda";
    expect(getEconomy(state).income).toBeCloseTo(base.income * 0.5);
    expect(state.incomeModifiers.map((m) => m.id)).toEqual(["second"]);
    state.time.day = 1;
    state.time.period = "mati";
    expect(getEconomy(state).income).toBeCloseTo(base.income);
    expect(state.incomeModifiers).toEqual([]);
  });
  it("removes expired modifiers through the shared array of an Engine average-state snapshot", () => {
    const engine = setup(),
      state = engine.state;
    state.incomeModifiers.push({
      id: "expired",
      ratio: 0,
      untilDay: 0,
      untilPeriod: "mati",
    });
    getEconomy({ ...state, happiness: { ...state.happiness } });
    expect(state.incomeModifiers).toEqual([]);
  });
});
