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

export class ReactionsService {
  private readonly off: Array<() => void>;
  private readonly abort = new AbortController();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private grid: ReturnType<Engine["computeLayers"]>;
  private items: Map<string, { cell: Cell; itemId: string }>;
  private pending = new Map<
    string,
    { person: Protagonist; before: LayerValues }
  >();
  private changes: string[] = [];
  private disposed = false;
  constructor(
    private readonly engine: Engine,
    private readonly bus: EventBus = engine.bus,
    private readonly api: AIClient = defaultClient,
  ) {
    this.grid = engine.computeLayers();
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
      }),
      bus.on("gameLoaded", () => {
        clearTimeout(this.timer);
        this.pending.clear();
        this.changes = [];
        this.grid = engine.computeLayers();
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
          before: sampleLayers(this.grid, [person.home]),
        });
    }
    this.grid = this.engine.computeLayers();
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
      seen = new Set<string>();
    const layerChanges: LayerChange[] = [];
    for (const entry of people)
      if (!seen.has(cellKey(entry.person.home))) {
        seen.add(cellKey(entry.person.home));
        layerChanges.push({
          cell: { ...entry.person.home },
          before: entry.before,
          after: sampleLayers(layers, [entry.person.home]),
        });
      }
    const change = [...new Set(this.changes)].join("; ");
    this.pending.clear();
    this.changes = [];
    const response = await this.api.reactions(
      {
        protagonists: structuredClone(people.map((entry) => entry.person)),
        change,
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
      this.bus.emit("reactionsReceived", { reactions, provenance: reactionsProvenance(response.source, layerChanges, change, people.map((entry) => entry.person)) });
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
