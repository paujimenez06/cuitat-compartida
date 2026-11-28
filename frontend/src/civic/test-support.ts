import { Engine } from "../engine";
import { EventBus } from "../core/events";
import { map, scriptedConflicts } from "../config";
import { buildContext } from "../ai/context";
import type { Requests } from "../ai/client";
import type { Conflict } from "../core/contracts";

export function testEngine(): Engine {
  return new Engine(structuredClone(map), undefined, new EventBus());
}
export function testConflict(engine: Engine, id = "test-noise"): Conflict {
  return {
    ...structuredClone(scriptedConflicts[0]),
    id,
    cell: {
      ...engine.state.protagonists.find((person) => person.id === "montse")!
        .home,
    },
  };
}
export function requests(engine: Engine): Requests {
  const context = buildContext(engine),
    protagonists = structuredClone(engine.state.protagonists),
    conflict = testConflict(engine);
  return {
    reactions: {
      protagonists,
      change: "Nova terrassa",
      layerChanges: context.layerSamples.slice(0, 2).map((sample) => ({
        cell: sample.cell,
        before: sample.values,
        after: sample.values,
      })),
      time: context.time,
    },
    director: { context, protagonists, pastConflicts: [] },
    resolve: {
      context,
      protagonists,
      conflict,
      optionId: "a",
      customMeasure: null,
    },
    assembly: {
      context,
      protagonists,
      conflict,
      history: [],
      proposal: null,
      round: 0,
    },
    feed: { context, protagonists, trigger: "test" },
    chronicle: { context, protagonists, decisions: [], happinessHistory: [] },
    walk: { protagonist: protagonists[0], period: "nit", route: [] },
  };
}
export function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
