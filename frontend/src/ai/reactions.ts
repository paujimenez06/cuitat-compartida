import type {
  Cell,
  LayerChange,
  LayerValues,
  Protagonist,
} from "../core/contracts";
import type { EventBus } from "../core/events";
import type { Engine } from "../engine";
import { sampleLayers } from "../engine/layers";

import { applyImpacts } from "../civic/effects";
import { cellKey, distance, uniqueId } from "../civic/shared";
import { client as defaultClient, type AIClient } from "./client";
import { reactionsProvenance } from "./provenance";

/** Home and its surroundings (radius 2), the same area satisfaction reads as "home". */
function around(home: Cell): Cell[] {
  const cells: Cell[] = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
    if (dx * dx + dy * dy <= 4 && home.x + dx >= 0 && home.y + dy >= 0) cells.push({ x: home.x + dx, y: home.y + dy });
  return cells;
}

export class ReactionsService {
  private readonly off: Array<() => void>;
  private readonly abort = new AbortController();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private grid: ReturnType<Engine["computeLayers"]>;
  /** The same city at night: a terrace or a park changes little in the morning and a lot at night. */
  private nightGrid: ReturnType<Engine["computeLayers"]>;
  private items: Map<string, { cell: Cell; itemId: string }>;
  private pending = new Map<
    string,
    { person: Protagonist; before: LayerValues; beforeNight: LayerValues }
  >();
  private changes: string[] = [];
  private disposed = false;
  constructor(
    private readonly engine: Engine,
    private readonly bus: EventBus = engine.bus,
    private readonly api: AIClient = defaultClient,
  ) {
    this.grid = engine.computeLayers();
    this.nightGrid = engine.computeLayers("nit");
    this.items = this.snapshotItems();
    this.off = [
      bus.on("constructionCompleted", (item) =>
        this.capture(
          [item.cell],
          engine.config.catalog.find((c) => c.id === item.itemId)?.radius ?? 1,
          "Construcció d’un element",
        ),
      ),
      bus.on("constructionRemoved", ({ uid }) => {
        const item = this.items.get(uid);
        if (item)
          this.capture(
            [item.cell],
            engine.config.catalog.find((c) => c.id === item.itemId)?.radius ??
              1,
            "Retirada d’un element",
          );
      }),
      bus.on("roadDrawn", ({ roads }) =>
        this.capture(
          roads.map((road) => road.cell),
          Math.max(
            0,
            ...roads.map(
              (road) =>
                engine.config.catalog.find((item) => item.id === road.type)
                  ?.radius ?? 1,
            ),
          ),
          "Canvis als carrers",
        ),
      ),
      bus.on("zonePainted", ({ zones }) =>
        this.capture(
          zones.map((zone) => zone.cell),
          1,
          "Canvis de zonificació",
        ),
      ),
      bus.on("policyActivated", (policy) =>
        this.capture(
          policy.scope.kind === "city"
            ? engine.state.protagonists.map((p) => p.home)
            : policy.scope.cells,
          0,
          "Activació d’una política",
        ),
      ),
      bus.on("periodChanged", () => {
        this.grid = engine.computeLayers();
        this.nightGrid = engine.computeLayers("nit");
      }),
      bus.on("gameLoaded", () => {
        clearTimeout(this.timer);
        this.pending.clear();
        this.changes = [];
        this.grid = engine.computeLayers();
        this.nightGrid = engine.computeLayers("nit");
        this.items = this.snapshotItems();
      }),
    ];
  }
  private snapshotItems() {
    return new Map(
      this.engine.state.items.map((item) => [
        item.uid,
        { cell: { ...item.cell }, itemId: item.itemId },
      ]),
    );
  }
  private capture(cells: readonly Cell[], radius: number, label: string): void {
    if (this.disposed) return;
    for (const person of this.engine.state.protagonists) {
      const sites = [
        person.home,
        ...person.routine.flatMap((entry) => (entry.cell ? [entry.cell] : [])),
      ];
      if (
        cells.some((cell) =>
          sites.some((site) => distance(cell, site) <= radius + 2),
        ) &&
        !this.pending.has(person.id)
      )
        this.pending.set(person.id, {
          person,
          before: sampleLayers(this.grid, around(person.home)),
          beforeNight: sampleLayers(this.nightGrid, around(person.home)),
        });
    }
    this.grid = this.engine.computeLayers();
    this.nightGrid = this.engine.computeLayers("nit");
    this.items = this.snapshotItems();
    if (!this.pending.size) return;
    this.changes.push(label);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flush();
    }, this.engine.config.balance.ai.reactionsDebounceRealSeconds * 1000);
  }
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.disposed || !this.pending.size) return;
    const state = this.engine.state,
      people = [...this.pending.values()];
    const layers = this.engine.computeLayers(),
      nightLayers = this.engine.computeLayers("nit"),
      seen = new Set<string>();
    const change = (a: LayerValues, b: LayerValues) =>
      (Object.keys(a) as Array<keyof LayerValues>).reduce((sum, key) => sum + Math.abs(b[key] - a[key]), 0);
    const layerChanges: LayerChange[] = [];
    for (const entry of people)
      if (!seen.has(cellKey(entry.person.home))) {
        seen.add(cellKey(entry.person.home));
        // Report whichever moment the change is felt most: now, or tonight.
        const after = sampleLayers(layers, around(entry.person.home));
        const afterNight = sampleLayers(nightLayers, around(entry.person.home));
        const night = change(entry.beforeNight, afterNight) > change(entry.before, after);
        layerChanges.push({
          cell: { ...entry.person.home },
          before: night ? entry.beforeNight : entry.before,
          after: night ? afterNight : after,
        });
      }
    const changeLabel = [...new Set(this.changes)].join("; ");
    this.pending.clear();
    this.changes = [];
    const response = await this.api.reactions(
      {
        protagonists: structuredClone(people.map((entry) => entry.person)),
        change: changeLabel,
        layerChanges,
        time: { ...state.time },
      },
      this.abort.signal,
    );
    if (this.disposed || state !== this.engine.state) return;
    const ids = new Set(people.map((entry) => entry.person.id));
    const reactions = response.reactions
      .filter((reaction) => ids.has(reaction.protagonistId))
      .map((reaction) => {
        const accepted = applyImpacts(
          state,
          [
            {
              target: { kind: "protagonist", id: reaction.protagonistId },
              delta: reaction.memoryModifier,
              memory: reaction.memory,
            },
          ],
          uniqueId(state, "reaction"),
          this.engine.config.balance,
        );
        return { ...reaction, memoryModifier: accepted[0]?.delta ?? 0 };
      });
    if (reactions.length) {
      this.engine.refreshHappiness(true);
      this.bus.emit("reactionsReceived", { reactions, provenance: reactionsProvenance(response.source, layerChanges, changeLabel, people.map((entry) => entry.person)) });
    }
  }
  dispose(): void {
    this.disposed = true;
    clearTimeout(this.timer);
    this.abort.abort();
    this.off.forEach((off) => off());
    this.pending.clear();
  }
}
