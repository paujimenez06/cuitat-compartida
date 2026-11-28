import { afterEach, describe, expect, it, vi } from "vitest";
import { IncidentsService, incidentProbability } from "./incidents";
import { PetitionsService, blockedStreetCells } from "./petitions";
import { buildContext } from "../ai/context";
import { testEngine } from "./test-support";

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
  vi.restoreAllMocks();
});

describe("deterministic civic incidents", () => {
  it("generates the same incidents and seed in matching cities, never exceeding three active", () => {
    const a = setup(),
      b = setup();
    a.state.time.period = b.state.time.period = "nit";
    a.state.time.dayOfWeek = b.state.time.dayOfWeek = 6;
    const x = keep(new IncidentsService(a)),
      y = keep(new IncidentsService(b));
    for (let i = 0; i < 10; i++) {
      x.generate();
      y.generate();
    }
    expect(a.state.incidents).toEqual(b.state.incidents);
    expect(a.state.randomSeed).toBe(b.state.randomSeed);
    expect(a.state.incidents.length).toBeLessThanOrEqual(3);
    expect(
      a.state.incidents.every((incident) => incident.responses.length === 4),
    ).toBe(true);
  });
  it("increases relevant risks by period/layers and lowers risks near infrastructure", () => {
    const layers = {
      noise: 80,
      light: 0,
      activity: 10,
      cleanliness: 10,
      accessibility: 50,
      traffic: 30,
    };
    expect(
      incidentProbability("litter", layers, true, true, true, true, false),
    ).toBeGreaterThan(
      incidentProbability("litter", layers, false, false, false, true, false),
    );
    expect(
      incidentProbability(
        "dog_fouling",
        layers,
        false,
        false,
        false,
        true,
        true,
      ),
    ).toBeLessThan(
      incidentProbability(
        "dog_fouling",
        layers,
        false,
        false,
        false,
        true,
        false,
      ),
    );
    expect(
      incidentProbability(
        "night_shouting",
        layers,
        false,
        true,
        true,
        true,
        false,
      ),
    ).toBe(0);
    expect(
      incidentProbability(
        "night_shouting",
        layers,
        true,
        true,
        true,
        true,
        false,
      ),
    ).toBeGreaterThan(
      incidentProbability(
        "night_shouting",
        layers,
        true,
        false,
        true,
        true,
        false,
      ),
    );
  });
  it("marks three repeated occurrences for the director without adding unsupported context fields", () => {
    const engine = setup(),
      service = keep(new IncidentsService(engine));
    for (let i = 0; i < 3; i++)
      service.recordOccurrence("litter", { x: 17, y: 22 });
    expect(engine.state.incidents).toHaveLength(1);
    expect(service.getEscalations()).toHaveLength(1);
    expect(
      buildContext(engine, service.getEscalations()).recentDecisions.at(-1)
        ?.kind,
    ).toBe("incidentEscalation");
    expect(engine.state.incidents[0].description).not.toMatch(
      /joves|nouvinguts|culpa/i,
    );
    service.dispose();
    const restored = keep(new IncidentsService(engine));
    expect(restored.getEscalations()).toHaveLength(1);
  });
  it("keeps counting repeated incidents when all three active slots are occupied", () => {
    const engine = setup(),
      service = keep(new IncidentsService(engine));
    const cell = engine.state.roads[0].cell;
    service.recordOccurrence("litter", cell);
    service.recordOccurrence("dog_fouling", cell);
    service.recordOccurrence("graffiti", cell);
    engine.state.randomSeed = 0;
    service.generate();
    expect(engine.state.incidents).toHaveLength(3);
    expect(
      engine.state.incidents.find((i) => i.type === "litter")?.description,
    ).toContain("2 vegades");
  });
  it("sanctions immediately with distinct group effects and removes the incident", () => {
    const engine = setup(),
      service = keep(new IncidentsService(engine)),
      incident = service.recordOccurrence("litter", { x: 17, y: 22 })!;
    const result = service.respond(incident.id, "sanction");
    expect(result).toMatchObject({ ok: true, resolved: true });
    expect(engine.state.incidents).toEqual([]);
    expect(engine.state.groupModifiers.joves).toBe(-3);
    expect(engine.state.groupModifiers.comerciants).toBe(2);
  });
  it("education charges once, waits a game period and then resolves without clear losers", () => {
    const engine = setup(),
      service = keep(new IncidentsService(engine)),
      incident = service.recordOccurrence("graffiti", { x: 17, y: 22 })!;
    const before = engine.state.money;
    expect(service.respond(incident.id, "educate")).toMatchObject({
      pending: true,
      resolved: false,
    });
    service.respond(incident.id, "educate");
    expect(engine.state.money).toBe(before - 40);
    service.tick(59.9);
    expect(engine.state.incidents).toHaveLength(1);
    service.tick(0.1);
    expect(engine.state.incidents).toEqual([]);
    expect(
      Object.values(engine.state.groupModifiers).every((value) => value! >= 0),
    ).toBe(true);
  });
  it("infrastructure buys a valid adjacent-road item and leaves unfunded incidents untouched", () => {
    const engine = setup(),
      service = keep(new IncidentsService(engine)),
      incident = service.recordOccurrence("litter", { x: 17, y: 22 })!;
    const buy = vi.spyOn(engine, "buyItem"),
      before = engine.state.money;
    expect(service.respond(incident.id, "infrastructure").resolved).toBe(true);
    expect(buy).toHaveBeenCalledOnce();
    expect(engine.state.money).toBe(before - 30);
    expect(engine.state.items.at(-1)?.itemId).toBe("bin");
    const locked = service.recordOccurrence("dog_fouling", { x: 17, y: 22 })!;
    expect(service.respond(locked.id, "infrastructure")).toMatchObject({
      ok: false,
      reason: expect.stringContaining("desbloquejada"),
    });
    expect(buy).toHaveBeenCalledOnce();
    const other = service.recordOccurrence("parked_scooters", {
      x: 17,
      y: 22,
    })!;
    engine.state.money = 0;
    expect(service.respond(other.id, "infrastructure").ok).toBe(false);
    expect(engine.state.incidents.some((i) => i.id === other.id)).toBe(true);
    expect(buy).toHaveBeenCalledOnce();
  });
  it("ignoring keeps the incident active and persists worsening layers through the existing effect ledger", () => {
    const engine = setup(),
      service = keep(new IncidentsService(engine)),
      incident = service.recordOccurrence("litter", { x: 17, y: 22 })!;
    const before =
      engine.computeLayers().cleanliness[22 * engine.map.width + 17];
    expect(service.respond(incident.id, "ignore")).toMatchObject({
      ok: true,
      resolved: false,
    });
    expect(engine.state.incidents).toHaveLength(1);
    expect(
      engine.computeLayers().cleanliness[22 * engine.map.width + 17],
    ).toBeLessThan(before);
  });
});

describe("petitions and protests", () => {
  it("reuses an unattended petition after happiness recovers and falls again without looping", () => {
    const engine = setup(),
      service = keep(new PetitionsService(engine));
    const petition = service.openPetition("gent_gran");
    engine.state.happiness.byGroup.gent_gran = 50;
    service.tick(1);
    engine.state.happiness.byGroup.gent_gran = 20;
    service.tick(240);
    expect(engine.state.petitions).toHaveLength(1);
    expect(engine.state.petitions[0].id).toBe(petition.id);
  });
  it("opens a petition after one uninterrupted low-happiness day; ignore starts a timed road protest", () => {
    const engine = setup(),
      service = keep(new PetitionsService(engine));
    engine.state.happiness.byGroup.gent_gran = 20;
    const opened = vi.fn(),
      protested = vi.fn();
    engine.bus.on("petitionOpened", opened);
    engine.bus.on("protestStarted", protested);
    service.tick(239.9);
    expect(engine.state.petitions).toEqual([]);
    service.tick(0.1);
    expect(opened).toHaveBeenCalledOnce();
    const petition = engine.state.petitions[0];
    expect(petition.signatures).toBeGreaterThan(0);
    expect(service.respond(petition.id, "ignore")).toBe(true);
    expect(engine.state.groupModifiers.gent_gran).toBe(-5);
    expect(service.respond(petition.id, "ignore")).toBe(false);
    service.tick(60);
    expect(protested).toHaveBeenCalledOnce();
    expect(engine.state.protests).toHaveLength(1);
    expect(service.blockedCells()).toHaveLength(3);
    const first = blockedStreetCells(engine.state)[0];
    expect(
      engine.state.roads.some(
        (road) => road.cell.x === first.x && road.cell.y === first.y,
      ),
    ).toBe(true);
    service.tick(29.9);
    expect(engine.state.protests).toHaveLength(1);
    service.tick(0.1);
    expect(service.blockedCells()).toEqual([]);
  });
  it("attending applies +10 and prevents a protest; recovery resets uninterrupted-low timers", () => {
    const engine = setup(),
      service = keep(new PetitionsService(engine));
    engine.state.happiness.byGroup.joves = 20;
    service.tick(200);
    engine.state.happiness.byGroup.joves = 30;
    service.tick(1);
    engine.state.happiness.byGroup.joves = 20;
    service.tick(239);
    expect(engine.state.petitions).toEqual([]);
    service.tick(1);
    const petition = engine.state.petitions[0];
    expect(service.respond(petition.id, "attend")).toBe(true);
    expect(petition.addressed).toBe(true);
    expect(engine.state.groupModifiers.joves).toBe(10);
    service.tick(60);
    expect(engine.state.protests).toEqual([]);
  });
  it("a long elapsed interval preserves petition/protest deadlines and expires the road blockage", () => {
    const engine = setup(),
      service = keep(new PetitionsService(engine));
    engine.state.happiness.byGroup.gent_gran = 20;
    service.tick(500);
    expect(engine.state.petitions).toHaveLength(1);
    expect(engine.state.protests).toEqual([]);
    expect(
      engine.state.decisions.some(
        (decision) => decision.kind === "protestStarted",
      ),
    ).toBe(true);
  });
});
