// Task 031: "Per què?" data comes from the request the AI actually received.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AiProvenance, CityContext, Conflict } from "../core/contracts";
import { testConflict, testEngine } from "../civic/test-support";
import { AIClient } from "./client";
import { buildContext } from "./context";
import { ConflictDirector } from "./director";
import { conflictProvenance, contextProvenance, extremeLayers, reactionsProvenance, zoneValues } from "./provenance";

const values = (overrides: Partial<Record<string, number>> = {}) =>
  ({ noise: 50, light: 50, activity: 50, cleanliness: 50, accessibility: 50, traffic: 50, ...overrides });
const cleanups: Array<() => void> = [];
afterEach(() => { cleanups.splice(0).reverse().forEach(dispose => dispose()); vi.restoreAllMocks(); });

describe("provenance", () => {
  it("keeps the three layers furthest from neutral, rounded", () => {
    expect(extremeLayers(values({ noise: 81.6, light: 20, activity: 55, traffic: 49 })))
      .toEqual([{ layer: "noise", value: 82 }, { layer: "light", value: 20 }, { layer: "activity", value: 55 }]);
  });

  it("a conflict uses the sample closest to its place, the last decision and its groups", () => {
    const context = {
      layerSamples: [{ cell: { x: 0, y: 0 }, values: values({ cleanliness: 10 }) }, { cell: { x: 20, y: 14 }, values: values({ noise: 85 }) }],
      recentDecisions: [{ id: "d1", day: 0, kind: "placeItem", summary: "Terrassa a la plaça", impacts: [] },
        { id: "d2", day: 0, kind: "incidentEscalation", summary: "Brutícia a la vorera", impacts: [] }],
    } as unknown as CityContext;
    const conflict = { cell: { x: 21, y: 14 }, groupIds: ["gent_gran", "comerciants"] } as unknown as Conflict;
    const result = conflictProvenance(conflict, "ai", context);
    expect(result.layers[0]).toEqual({ layer: "noise", value: 85 });
    expect(result.decision).toBe("Terrassa a la plaça");
    expect(result.groups).toEqual(["gent_gran", "comerciants"]);
    // The engine's measurement at the place wins over the request sample.
    expect(conflictProvenance(conflict, "ai", context, values({ light: 15 })).layers[0]).toEqual({ layer: "light", value: 15 });
  });

  it("reactions show what changed most at the neighbours' homes", () => {
    const result = reactionsProvenance("fallback", [{ cell: { x: 1, y: 1 }, before: values(), after: values({ noise: 70, light: 51 }) }],
      "Nova terrassa", [{ groupIds: ["gent_gran"] }, { groupIds: ["joves", "gent_gran"] }]);
    expect(result).toEqual({ source: "fallback", layers: [{ layer: "noise", value: 70 }, { layer: "light", value: 51 }], decision: "Nova terrassa", groups: ["gent_gran", "joves"] });
  });

  it("the feed summarises the city sample", () => {
    const engine = testEngine(); cleanups.push(() => engine.dispose());
    const result = contextProvenance("ai", buildContext(engine));
    expect(result.source).toBe("ai");
    expect(result.layers.length).toBeLessThanOrEqual(3);
  });
});

describe("zone around a conflict", () => {
  it("takes the loudest and the darkest cell within the radius, not one cell", () => {
    const width = 10, height = 10, fill = (value: number) => new Array(width * height).fill(value);
    const grid = { width, height, noise: fill(5), light: fill(60), activity: fill(12), cleanliness: fill(50), accessibility: fill(50), traffic: fill(0) };
    grid.noise[5 * width + 7] = 70; // a terrace 2 cells away
    grid.light[5 * width + 3] = 8; // a dark corner 2 cells away
    grid.noise[0] = 99; // far away: ignored
    const zone = zoneValues(grid, { x: 5, y: 5 }, 4);
    expect(zone.noise).toBe(70);
    expect(zone.light).toBe(8);
    expect(zone.cleanliness).toBe(50);
  });
});

describe("director", () => {
  it("tells who wrote a conflict just before opening it; scripted conflicts are local text", () => {
    const engine = testEngine(); cleanups.push(() => engine.dispose());
    const director = new ConflictDirector(engine, engine.bus, new AIClient()); cleanups.push(() => director.dispose());
    const events: string[] = []; let received: AiProvenance | null = null;
    engine.bus.on("conflictProvenance", ({ conflictId, provenance }) => { events.push(`provenance:${conflictId}`); received = provenance; });
    engine.bus.on("conflictOpened", conflict => events.push(`opened:${conflict.id}`));
    director.open(testConflict(engine, "local-one"));
    expect(events).toEqual(["provenance:local-one", "opened:local-one"]);
    expect(received!.source).toBe("fallback");
    // Only one conflict can be open at a time: a second game for the AI case.
    const other = testEngine(); cleanups.push(() => other.dispose());
    const second = new ConflictDirector(other, other.bus, new AIClient()); cleanups.push(() => second.dispose());
    let fromAi: AiProvenance | null = null;
    other.bus.on("conflictProvenance", ({ provenance }) => { fromAi = provenance; });
    expect(second.open(testConflict(other, "ai-one"), { source: "ai", context: buildContext(other) })).toBe(true);
    expect(fromAi!.source).toBe("ai");
  });
});
