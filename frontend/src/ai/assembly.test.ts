import { describe, expect, it, vi } from "vitest";
import type { AssemblyStance, AssemblyTurnRequest, AssemblyTurnResponse } from "../core/contracts";
import type { AIClient, StreamCallbacks } from "./client";
import { AssemblySession, localStance, localTurn } from "./assembly";
import { testConflict, testEngine } from "../civic/test-support";

type Script = (request: AssemblyTurnRequest, callbacks: StreamCallbacks) => AssemblyTurnResponse;

function fakeApi(script: Script): AIClient {
  return {
    assemblyStream: vi.fn(async (request: AssemblyTurnRequest, callbacks: StreamCallbacks = {}) => {
      const response = script(request, callbacks);
      for (const message of response.messages) callbacks.message?.(message);
      callbacks.final?.(response);
      return response;
    }),
  } as unknown as AIClient;
}

const ids = ["montse", "jordi", "pau"];
function turn(request: AssemblyTurnRequest, stances: Array<AssemblyStance | null>): AssemblyTurnResponse {
  return {
    source: "ai",
    messages: ids.map((protagonistId, i) => ({ protagonistId, text: `Missatge ${request.round}`, stance: stances[i] })),
    proposals: [{ id: "p1", text: "Hora de silenci" }, { id: "p2", text: "Insonoritzar" }, { id: "p3", text: "Provar-ho un mes" }],
    outcome: null,
    resolution: null,
  };
}

function setup(script: Script) {
  const engine = testEngine();
  const conflict = testConflict(engine);
  engine.state.activeConflicts.push(conflict);
  const events: string[] = [];
  engine.bus.on("conflictResolved", () => events.push("conflictResolved"));
  engine.bus.on("assemblyClosed", ({ outcome }) => events.push(`assemblyClosed:${outcome}`));
  const session = new AssemblySession(engine, conflict, engine.bus, fakeApi(script));
  return { engine, conflict, session, events };
}

describe("assembly session", () => {
  it("runs positions → proposal → responses → consensus and closes the assembly", async () => {
    const { session, events, engine, conflict } = setup((request) =>
      turn(request, request.round === 0 ? [null, null, null] : ["accepta", "accepta", "accepta"]));
    await session.start();
    expect(session.state.phase).toBe("proposal");
    expect(session.state.messages).toHaveLength(3);
    expect(session.state.proposals).toHaveLength(3);
    await session.propose("Una hora de silenci a la plaça");
    expect(session.state.phase).toBe("done");
    expect(session.state.outcome).toBe("consens");
    expect(events).toEqual(["conflictResolved", "assemblyClosed:consens"]);
    expect(engine.state.activeConflicts.some((c) => c.id === conflict.id)).toBe(false);
    expect(session.state.proposalMarks).toEqual([{ index: 3, text: "Una hora de silenci a la plaça" }]);
  });

  it("opens a second round when someone negotiates and stops after two rounds", async () => {
    const { session, events } = setup((request) =>
      turn(request, request.round === 0 ? [null, null, null] : ["accepta", "negocia", "accepta"]));
    await session.start();
    await session.propose("Primera proposta");
    expect(session.state.phase).toBe("proposal");
    expect(session.state.round).toBe(1);
    await session.propose("Segona proposta");
    expect(session.state.phase).toBe("done");
    expect(session.state.round).toBe(2);
    expect(session.state.outcome).toBe("majoria");
    expect(events).toContain("assemblyClosed:majoria");
  });

  it("keeps the conflict active and closes the assembly without agreement", async () => {
    const { session, events, engine, conflict } = setup((request) =>
      turn(request, request.round === 0 ? [null, null, null] : ["rebutja", "rebutja", "accepta"]));
    await session.start();
    await session.propose("Tancar la plaça");
    expect(session.state.outcome).toBe("sense_acord");
    expect(events).toEqual(["assemblyClosed:sense_acord"]);
    expect(engine.state.activeConflicts.some((c) => c.id === conflict.id)).toBe(true);
  });

  it("a stream reset removes the provisional messages of that round", async () => {
    const { session } = setup((request, callbacks) => {
      callbacks.message?.({ protagonistId: "montse", text: "provisional", stance: null });
      callbacks.reset?.();
      return turn(request, [null, null, null]);
    });
    await session.start();
    expect(session.state.messages.map((m) => m.text)).not.toContain("provisional");
    expect(session.state.messages).toHaveLength(3);
  });

  it("replaces an effect-free backend fallback with local stances", async () => {
    const { session } = setup((request) => ({ ...turn(request, ids.map(() => "negocia")), source: "fallback", proposals: [] }));
    await session.start();
    expect(session.state.proposals.length).toBeGreaterThan(0);
    await session.propose("Limitar l'horari de la terrassa a les 23 h");
    const stances = Object.fromEntries(session.state.messages.slice(3).map((m) => [m.protagonistId, m.stance]));
    expect(stances.montse).toBe("accepta");
    expect(stances.jordi).toBe("rebutja");
    expect(session.state.phase).not.toBe("positions");
  });

  it("leaving halfway counts as no agreement", async () => {
    const { session, events } = setup((request) => turn(request, [null, null, null]));
    await session.start();
    session.abandon();
    expect(session.state.outcome).toBe("sense_acord");
    expect(events).toEqual(["assemblyClosed:sense_acord"]);
  });

  it("ignores empty proposals and trims long ones", async () => {
    const { session } = setup((request) => turn(request, request.round === 0 ? [null, null, null] : ["accepta", "accepta", "accepta"]));
    await session.start();
    await session.propose("   ");
    expect(session.state.phase).toBe("proposal");
    await session.propose("x".repeat(400));
    expect(session.state.proposal).toHaveLength(280);
  });
});

describe("offline stances", () => {
  it("quiet-loving neighbours accept quiet measures; activity-loving ones resist restrictions", () => {
    const engine = testEngine();
    const montse = engine.state.protagonists.find((p) => p.id === "montse")!;
    const pau = engine.state.protagonists.find((p) => p.id === "pau")!;
    expect(localStance(montse, "Una hora de silenci a la nit")).toBe("accepta");
    expect(localStance(pau, "Limitar i prohibir la música a la plaça")).toBe("rebutja");
    expect(localStance(pau, "Un espai per a joves amb activitat")).toBe("accepta");
  });

  it("local positions come from each neighbour's personality", () => {
    const engine = testEngine();
    const conflict = testConflict(engine);
    const protagonists = engine.state.protagonists.filter((p) => ids.includes(p.id));
    const response = localTurn({ conflict, protagonists, history: [], proposal: null, round: 0, context: {} as never });
    expect(response.messages).toHaveLength(3);
    expect(response.messages[0].text).toContain(conflict.title);
    expect(response.proposals.length).toBeGreaterThan(0);
  });
});
