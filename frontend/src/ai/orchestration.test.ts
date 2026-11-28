import { afterEach, describe, expect, it, vi } from "vitest";
import { AIClient } from "./client";
import { ReactionsService } from "./reactions";
import { ConflictDirector } from "./director";
import { FeedService } from "./feed";
import { buildContext } from "./context";
import { localResolve } from "./fallbacks";
import { jsonResponse, testConflict, testEngine } from "../civic/test-support";

const cleanups: Array<() => void> = [];
function setup() {
  const engine = testEngine();
  cleanups.push(() => engine.dispose());
  return engine;
}
function keep<T extends { dispose(): void }>(service: T): T {
  cleanups.push(() => service.dispose());
  return service;
}
afterEach(() => {
  cleanups
    .splice(0)
    .reverse()
    .forEach((dispose) => dispose());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("context and batched reactions", () => {
  it("samples inhabited extremes without duplicates and keeps ten decisions including repeated-incident evidence", () => {
    const engine = setup();
    engine.state.time.period = "nit";
    engine.state.decisions = Array.from({ length: 20 }, (_, i) => ({
      id: `d${i}`,
      day: 0,
      kind: "test",
      summary: "Canvi de ciutat",
      impacts: [],
    }));
    const context = buildContext(engine, [
      {
        id: "repeated",
        day: 0,
        kind: "incidentEscalation",
        summary: "Tres incidències a la mateixa zona.",
        impacts: [],
      },
    ]);
    expect(context.recentDecisions).toHaveLength(10);
    expect(context.recentDecisions.at(-1)?.id).toBe("repeated");
    expect(context.layerSamples.length).toBeGreaterThan(0);
    expect(context.layerSamples.length).toBeLessThanOrEqual(30);
    expect(
      new Set(
        context.layerSamples.map(
          (sample) => `${sample.cell.x},${sample.cell.y}`,
        ),
      ).size,
    ).toBe(context.layerSamples.length);
    expect(
      context.layerSamples.every(
        (sample) =>
          engine.state.buildings.some(
            (b) =>
              b.residents > 0 &&
              b.cell.x === sample.cell.x &&
              b.cell.y === sample.cell.y,
          ) ||
          engine.state.protagonists.some(
            (p) => p.home.x === sample.cell.x && p.home.y === sample.cell.y,
          ),
      ),
    ).toBe(true);
    context.happiness.general = -1;
    expect(engine.state.happiness.general).not.toBe(-1);
  });
  it("debounces multiple changes into one request with several affected people and actual before/after layers", async () => {
    vi.useFakeTimers();
    const engine = setup();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async (_url, init) => {
        const request = JSON.parse(String(init?.body));
        return jsonResponse({
          source: "ai",
          reactions: request.protagonists.map((person: { id: string }) => ({
            protagonistId: person.id,
            phrase: "Parlem de com compartim el carrer.",
            emotion: "hopeful",
            memoryModifier: 3,
            memory: "Un canvi proper.",
          })),
        });
      });
    const service = keep(
      new ReactionsService(
        engine,
        engine.bus,
        new AIClient({ fetch: fetchMock }),
      ),
    );
    const received = vi.fn();
    engine.bus.on("reactionsReceived", received);
    engine.buyItem("terrace", { x: 17, y: 20 });
    engine.buyItem("streetlight", { x: 17, y: 21 });
    await vi.advanceTimersByTimeAsync(2999);
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(received).toHaveBeenCalledOnce();
    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request.protagonists.length).toBeGreaterThan(1);
    expect(request.layerChanges.length).toBeGreaterThan(1);
    expect(
      request.layerChanges.some(
        (change: {
          before: { activity: number };
          after: { activity: number };
        }) => change.after.activity !== change.before.activity,
      ),
    ).toBe(true);
    expect(
      engine.state.protagonists.some((p) =>
        p.memory.some((entry) => entry.modifier === 3),
      ),
    ).toBe(true);
    service.dispose();
    engine.buyItem("tree", { x: 17, y: 22 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
  it("retains removed-item locations and does not apply a stale response to a replacement game", async () => {
    const engine = setup(),
      api = new AIClient();
    let finish!: (value: { source: "ai"; reactions: [] }) => void;
    const spy = vi.spyOn(api, "reactions").mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const service = keep(new ReactionsService(engine, engine.bus, api));
    const home = engine.state.protagonists.find(
      (person) => person.id === "montse",
    )!.home;
    const item = engine.state.items
      .filter((item) => item.itemId === "streetlight")
      .sort(
        (a, b) =>
          Math.hypot(a.cell.x - home.x, a.cell.y - home.y) -
          Math.hypot(b.cell.x - home.x, b.cell.y - home.y),
      )[0];
    engine.removeItem(item.uid);
    const pending = service.flush();
    expect(spy).toHaveBeenCalledOnce();
    const replacement = testEngine();
    cleanups.push(() => replacement.dispose());
    engine.state = replacement.state;
    finish({ source: "ai", reactions: [] });
    await pending;
    expect(engine.state.protagonists.every((p) => p.memory.length === 0)).toBe(
      true,
    );
  });
});

describe("conflict director real/game time", () => {
  it("prewarms in the afternoon and opens the cached noise conflict immediately on the first eligible night", async () => {
    vi.useFakeTimers();
    const engine = setup(),
      api = new AIClient();
    engine.buyItem("terrace", { x: 17, y: 20 });
    const candidate = testConflict(engine, "cached-noise");
    const directorSpy = vi
      .spyOn(api, "director")
      .mockResolvedValue({ source: "ai", conflict: candidate });
    const director = keep(new ConflictDirector(engine, engine.bus, api));
    engine.state.time.period = "tarda";
    engine.bus.emit("periodChanged", { previous: "mati", current: "tarda" });
    await director.prepare();
    expect(directorSpy).toHaveBeenCalledOnce();
    expect(engine.state.activeConflicts).toEqual([]);
    engine.state.time.period = "nit";
    engine.bus.emit("periodChanged", { previous: "tarda", current: "nit" });
    expect(engine.state.activeConflicts).toHaveLength(1);
    expect(engine.state.activeConflicts[0].id).toBe(
      "demo-night-noise:cached-noise",
    );
    expect(engine.state.activeConflicts[0].title).toBe(
      "Soroll a la plaça de nit",
    );
    // Task 030: a conflict no longer pauses the game (it slows down to ×1).
    expect(engine.state.time.speed).toBe(1);
    await vi.advanceTimersByTimeAsync(500_000);
    expect(directorSpy).toHaveBeenCalledOnce();
  });
  it("guarantees the night tutorial without waiting for a slow backend and applies no retroactive penalty", () => {
    vi.useFakeTimers();
    const engine = setup(),
      api = new AIClient();
    engine.buyItem("terrace", { x: 17, y: 20 });
    vi.spyOn(api, "director").mockImplementation(() => new Promise(() => {}));
    keep(new ConflictDirector(engine, engine.bus, api));
    engine.skipToPeriod("nit");
    expect(engine.state.activeConflicts).toHaveLength(1);
    expect(engine.state.groupModifiers.gent_gran ?? 0).toBe(0);
  });
  it("respects active caps and real-time cooldowns, independent of game speed", async () => {
    vi.useFakeTimers();
    const engine = setup();
    engine.state.milestone = "vila";
    const api = new AIClient(),
      candidate = testConflict(engine, "interval-conflict");
    const spy = vi
      .spyOn(api, "director")
      .mockResolvedValue({ source: "ai", conflict: candidate });
    const director = keep(new ConflictDirector(engine, engine.bus, api));
    engine.setSpeed(4);
    await vi.advanceTimersByTimeAsync(89_000);
    expect(spy).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(spy).toHaveBeenCalledOnce();
    expect(engine.state.activeConflicts).toHaveLength(1);
    expect(director.open(testConflict(engine, "second"))).toBe(false);
    await vi.advanceTimersByTimeAsync(180_000);
    expect(spy).toHaveBeenCalledOnce();
  });
  it("applies unresolved severity penalties per game second and slowly restores unaffected groups", () => {
    const engine = setup(),
      director = keep(new ConflictDirector(engine));
    director.open(testConflict(engine));
    director.tick(10);
    expect(engine.state.groupModifiers.gent_gran).toBeCloseTo(-1);
    engine.state.groupModifiers.families = -2;
    director.tick(10);
    expect(engine.state.groupModifiers.gent_gran).toBeCloseTo(-2);
    expect(engine.state.groupModifiers.families).toBeCloseTo(-1.8);
    director.tick(100_000);
    expect(engine.state.groupModifiers.gent_gran).toBe(-15);
    expect(engine.state.groupModifiers.families).toBe(0);
  });
  it("charges an option once, keeps ignore active, and dispatches assembly without applying a negotiated result", async () => {
    const engine = setup(),
      api = new AIClient(),
      spy = vi
        .spyOn(api, "resolve")
        .mockImplementation(async (request) => localResolve(request));
    const director = keep(new ConflictDirector(engine, engine.bus, api)),
      conflict = testConflict(engine);
    director.open(conflict);
    const before = engine.state.money;
    const first = director.resolve(conflict.id, { optionId: "b" }),
      second = director.resolve(conflict.id, { optionId: "b" });
    expect(first).toBe(second);
    await first;
    expect(spy).toHaveBeenCalledOnce();
    expect(engine.state.money).toBe(before - 300);
    expect(engine.state.activeConflicts).toEqual([]);
    const ignored = testConflict(engine, "ignored");
    director.open(ignored);
    await director.resolve(ignored.id, { optionId: "d" });
    expect(engine.state.activeConflicts.map((c) => c.id)).toEqual(["ignored"]);
    expect(engine.state.time.speed).toBe(1);
    const assembled = vi.fn();
    engine.bus.on("assemblyOpened", assembled);
    await director.resolve(ignored.id, { optionId: "c" });
    expect(assembled).toHaveBeenCalledExactlyOnceWith({
      conflictId: "ignored",
    });
    expect(engine.state.activeConflicts).toHaveLength(1);
  });
  it("rejects unaffordable choices without calling the backend and accepts custom measures", async () => {
    const engine = setup(),
      api = new AIClient(),
      spy = vi
        .spyOn(api, "resolve")
        .mockImplementation(async (request) => localResolve(request));
    const director = keep(new ConflictDirector(engine, engine.bus, api)),
      conflict = testConflict(engine);
    director.open(conflict);
    engine.state.money = 0;
    await expect(
      director.resolve(conflict.id, { optionId: "b" }),
    ).rejects.toThrow("diners");
    expect(spy).not.toHaveBeenCalled();
    await director.resolve(conflict.id, {
      customMeasure: "Acordar un horari de descans",
    });
    expect(engine.state.activeConflicts).toEqual([]);
    expect(engine.state.groupModifiers.gent_gran).toBeGreaterThan(0);
  });
});

describe("feed", () => {
  it("uses a real interval, emits posts, retains thirty and exposes chronicle generation", async () => {
    vi.useFakeTimers();
    const engine = setup(),
      api = new AIClient();
    let n = 0;
    const request = vi.spyOn(api, "feed").mockImplementation(async () => ({
      source: "ai",
      headline: null,
      posts: [
        {
          id: `post-${++n}`,
          authorId: null,
          authorName: "Veïnat",
          text: "Compartim la ciutat.",
        },
      ],
    }));
    const chronicle = vi.spyOn(api, "chronicle").mockResolvedValue({
      source: "fallback",
      title: "Balanç",
      voices: [],
      closing: "Conviure és decidir.",
    });
    const service = keep(new FeedService(engine, engine.bus, api)),
      posted = vi.fn();
    engine.bus.on("feedPosted", posted);
    engine.setSpeed(4);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(request).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(posted).toHaveBeenCalledOnce();
    for (let i = 0; i < 35; i++) await service.request("decision");
    expect(service.getPosts()).toHaveLength(30);
    const result = await service.requestChronicle();
    expect(result.title).toBe("Balanç");
    expect(chronicle).toHaveBeenCalledOnce();
    const before = request.mock.calls.length;
    engine.bus.emit("conflictResolved", {
      conflictId: "test",
      resolution: {
        summary: "Acord",
        impacts: [],
        layerEffects: [],
        headline: null,
        resolved: true,
      },
    });
    await Promise.resolve();
    expect(request.mock.calls.length).toBe(before + 1);
  });
});
