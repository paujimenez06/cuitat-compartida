import type { CityContext, Conflict, DecisionRecord, Resolution, ResponseSource } from "../core/contracts";
import { COLECTIVOS } from "../core/contracts";
import type { EventBus } from "../core/events";
import type { Engine } from "../engine";
import { inBounds } from "../engine/grid";
import { applyResolution } from "../civic/effects";
import { GROUP_RECOVERY_PER_GAME_SECOND } from "../civic/constants";
import {
  clamp,
  distance,
  onGameTime,
  type GameTimeSubscription,
} from "../civic/shared";
import { AIClient, client as defaultClient } from "./client";
import { buildContext } from "./context";
import { RENT_OPTIONS, festivalConflict, rentConflict, scriptedConflict } from "./fallbacks";
import { festivalStartDay, festivalStatus } from "../engine/calendar";
import { isConflict } from "./validation";

import { conflictProvenance, zoneValues } from "./provenance";

/** Task 031: who wrote a conflict and with which context. */
interface ConflictOrigin { source: ResponseSource; context: CityContext | null }

export type ConflictChoice =
  | string
  | { optionId: string }
  | { customMeasure: string };
export class ConflictDirector {
  private readonly off: Array<() => void>;
  private readonly timer: ReturnType<typeof setInterval>;
  private readonly abort = new AbortController();
  private readonly clock: GameTimeSubscription;
  private cached: Conflict | null = null;
  /** Task 031: who wrote the cached conflict and with which context. */
  private cachedOrigin: ConflictOrigin | null = null;
  private pending: Promise<void> | null = null;
  private nextOpenAt = 0;
  private lastRequestAt = -Infinity;
  private demoOpened = false;
  private demoPending = false;
  private disposed = false;
  private readonly resolving = new Map<string, Promise<Resolution | null>>();
  constructor(
    private readonly engine: Engine,
    private readonly bus: EventBus = engine.bus,
    private readonly api: AIClient = defaultClient,
    private readonly escalations: () => readonly DecisionRecord[] = () => [],
  ) {
    this.reset();
    this.clock = onGameTime(engine, bus, (seconds) => this.tick(seconds));
    this.off = [
      bus.on("periodChanged", ({ current }) => {
        this.clock.flush();
        if (current === "tarda") void this.prepare();
        if (current === "nit") void this.festivalConflict();
        if (
          current === "nit" &&
          !this.demoOpened &&
          this.hasNoiseNearMontse()
        ) {
          this.demoPending = true;
          this.tryDemo();
        }
        this.check();
      }),
      this.clock,
      bus.on("gameLoaded", () => this.reset()),
      bus.on("householdsDisplaced", () => void this.rentConflict()),
    ];
    this.timer = setInterval(() => this.check(), 1000);
  }
  private rules() {
    return this.engine.config.balance.conflicts.byMilestone[
      this.engine.state.milestone
    ];
  }
  private interval(): number {
    return (this.rules().intervalRealSeconds ?? 90) * 1000;
  }
  private reset(): void {
    this.cached = null;
    this.demoPending = false;
    this.lastRequestAt = -Infinity;
    this.nextOpenAt = Date.now() + this.interval();
    this.demoOpened = [
      ...this.engine.state.activeConflicts,
      ...this.engine.state.resolvedConflicts.map((entry) => entry.conflict),
    ].some((conflict) => conflict.id.startsWith("demo-night-noise"));
  }
  private hasNoiseNearMontse(): boolean {
    const person = this.engine.state.protagonists.find(
      (p) => p.id === "montse",
    );
    if (!person) return false;
    return (
      this.engine.state.items.some((placed) => {
        const item = this.engine.config.catalog.find(
          (item) => item.id === placed.itemId,
        );
        return (
          item?.id === "terrace" &&
          distance(placed.cell, person.home) <= item.radius + 2
        );
      }) ||
      this.engine.state.buildings.some(
        (b) =>
          b.zone === "commercial" &&
          b.occupancy > 0 &&
          // The starter bar is on the plaza, 5 cells from Montse: it must trigger the tutorial conflict.
          distance(b.cell, person.home) <= 6,
      )
    );
  }
  private request() {
    return {
      context: buildContext(this.engine, this.escalations()),
      protagonists: structuredClone(this.engine.state.protagonists),
      pastConflicts: structuredClone(this.engine.state.resolvedConflicts),
    };
  }
  private tryDemo(): void {
    if (
      !this.demoPending ||
      this.demoOpened ||
      this.engine.state.activeConflicts.length >= this.rules().maximumActive
    )
      return;
    const request = this.request();
    const local = scriptedConflict(request, "night_noise");
    if (!local) return;
    const cached = this.cached;
    const usable =
      cached &&
      cached.protagonistIds.includes("montse") &&
      /soroll|nit|plaça/i.test(cached.title);
    const conflict = {
      ...(usable ? structuredClone(cached) : local),
      id: `demo-night-noise:${usable ? cached.id : "scripted"}`,
      title: "Soroll a la plaça de nit",
      cell: {
        ...this.engine.state.protagonists.find((p) => p.id === "montse")!.home,
      },
    };
    if (this.open(conflict, usable && this.cachedOrigin ? this.cachedOrigin : { source: "fallback", context: request.context })) {
      this.demoOpened = true;
      this.demoPending = false;
      this.cached = null;
    }
  }
  private festivalPending = false;
  /** Task 019: on the first night of a festival, a conflict about it (AI with a "festa" focus, local fallback). */
  async festivalConflict(): Promise<void> {
    const state = this.engine.state;
    const { active, activeDay } = festivalStatus(state, this.engine.config);
    if (!active || activeDay !== 1 || this.disposed || this.festivalPending) return;
    const start = festivalStartDay(active, this.engine.config);
    const id = `fest-${active.id}-${start}`;
    if ([...state.activeConflicts, ...state.resolvedConflicts.map((entry) => entry.conflict)].some((conflict) => conflict.id === id)) return;
    this.festivalPending = true;
    try {
      const request = { ...this.request(), focus: `festa: ${active.name}. ${active.conflictHints.join(" ")}` };
      const local = festivalConflict(request, active, start, state.preparations ?? []);
      const result = await this.api.director(request, this.abort.signal).catch(() => null);
      if (this.disposed || state !== this.engine.state) return;
      const ai = result?.source === "ai" ? result.conflict : null;
      this.open(ai ? { ...ai, id, cell: local.cell, options: local.options } : local, { source: ai ? "ai" : "fallback", context: request.context });
    } finally {
      this.festivalPending = false;
    }
  }
  private rentPending = false;
  /**
   * Task 020: when enough households have left because of rents, open "Els lloguers del barri".
   * The AI writes it around the "lloguers" focus; the options always come from the engine's housing policies.
   */
  async rentConflict(): Promise<void> {
    const state = this.engine.state;
    const rules = this.engine.config.balance.land.displacement;
    const today = state.time.day;
    const recent = (state.displacements ?? []).filter((entry) => entry.day > today - rules.windowDays);
    const households = recent.reduce((sum, entry) => sum + entry.households, 0);
    const already = [...state.activeConflicts, ...state.resolvedConflicts.map((entry) => entry.conflict)]
      .some((conflict) => conflict.id.startsWith("rent-") && Number(conflict.id.slice(5)) > today - 3);
    if (this.disposed || this.rentPending || already || households < rules.conflictHouseholds ||
      state.activeConflicts.length >= this.rules().maximumActive) return;
    this.rentPending = true;
    try {
      const request = { ...this.request(), focus: "lloguers" };
      const cell = recent.at(-1)!.cell;
      const local = rentConflict(request, cell, today);
      const result = await this.api.director(request, this.abort.signal).catch(() => null);
      if (this.disposed || state !== this.engine.state) return;
      const ai = result?.source === "ai" ? result.conflict : null;
      this.open(ai ? { ...ai, id: local.id, cell: local.cell, groupIds: local.groupIds, options: structuredClone(RENT_OPTIONS) } : local,
        { source: ai ? "ai" : "fallback", context: request.context });
    } finally {
      this.rentPending = false;
    }
  }
  async prepare(): Promise<void> {
    if (this.pending) return this.pending;
    if (
      this.disposed ||
      this.cached ||
      this.engine.state.activeConflicts.length >= this.rules().maximumActive ||
      (this.rules().scriptedTutorialOnly && this.demoOpened) ||
      Date.now() - this.lastRequestAt < this.interval()
    )
      return;
    const state = this.engine.state;
    this.lastRequestAt = Date.now();
    this.pending = (async () => {
      const request = this.request();
      const result = await this.api.director(request, this.abort.signal);
      if (
        this.disposed ||
        state !== this.engine.state ||
        (this.rules().scriptedTutorialOnly && this.demoOpened)
      )
        return;
      this.cached = result.conflict;
      this.cachedOrigin = { source: result.source, context: request.context };
      if (state.time.period === "nit" && this.demoPending) this.tryDemo();
      if (Date.now() >= this.nextOpenAt && !this.rules().scriptedTutorialOnly)
        this.openCached();
    })().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }
  private openCached(): void {
    if (this.cached && this.open(this.cached, this.cachedOrigin ?? undefined)) this.cached = null;
  }
  private check(): void {
    if (this.disposed) return;
    this.tryDemo();
    if (
      this.rules().scriptedTutorialOnly ||
      this.engine.state.activeConflicts.length >= this.rules().maximumActive ||
      Date.now() < this.nextOpenAt
    )
      return;
    if (this.cached) this.openCached();
    else void this.prepare();
  }
  /** @param origin who wrote the conflict and the context it saw (task 031); scripted conflicts are local text. */
  open(conflict: Conflict, origin: ConflictOrigin = { source: "fallback", context: null }): boolean {
    this.clock.flush();
    const state = this.engine.state;
    if (
      this.disposed ||
      !isConflict(conflict) ||
      !inBounds(this.engine.map, conflict.cell) ||
      state.activeConflicts.length >= this.rules().maximumActive ||
      state.activeConflicts.some((c) => c.id === conflict.id) ||
      state.resolvedConflicts.some(
        (c) => c.conflict.id === conflict.id && c.resolution.resolved,
      )
    )
      return false;
    state.activeConflicts.push(structuredClone(conflict));
    this.nextOpenAt = Date.now() + this.interval();
    // Task 031: "Per què?" shows what stands out around the conflict's place (engine measurement).
    const zone = zoneValues(this.engine.computeLayers(), conflict.cell);
    this.bus.emit("conflictProvenance", { conflictId: conflict.id, provenance: conflictProvenance(conflict, origin.source, origin.context, zone) });
    this.bus.emit("conflictOpened", structuredClone(conflict));
    return true;
  }
  tick(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const state = this.engine.state,
      { minimumModifier: min, maximumModifier: max } =
        this.engine.config.balance.ai;
    state.groupModifiers ??= {};
    let changed = false;
    for (const id of COLECTIVOS) {
      const severity = state.activeConflicts
        .filter((conflict) => conflict.groupIds.includes(id))
        .reduce((sum, conflict) => sum + conflict.severity, 0);
      const current = state.groupModifiers[id] ?? 0;
      const next = severity
        ? clamp(
            current -
              this.engine.config.balance.conflicts
                .unresolvedPenaltyPerSeverityPerGameSecond *
                severity *
                seconds,
            min,
            max,
          )
        : Math.sign(current) *
            Math.max(
              0,
              Math.abs(current) - GROUP_RECOVERY_PER_GAME_SECOND * seconds,
            ) || 0;
      if (next !== current) {
        state.groupModifiers[id] = next;
        changed = true;
      }
    }
    if (changed) this.engine.refreshHappiness();
  }
  resolve(
    conflictId: string,
    choice: ConflictChoice,
  ): Promise<Resolution | null> {
    const pending = this.resolving.get(conflictId);
    if (pending) return pending;
    const action = this.performResolution(conflictId, choice).finally(() =>
      this.resolving.delete(conflictId),
    );
    this.resolving.set(conflictId, action);
    return action;
  }
  private async performResolution(
    id: string,
    choice: ConflictChoice,
  ): Promise<Resolution | null> {
    const state = this.engine.state,
      conflict = state.activeConflicts.find((c) => c.id === id);
    if (!conflict || this.disposed) return null;
    const selected =
      typeof choice === "string"
        ? conflict.options.some((option) => option.id === choice)
          ? { optionId: choice }
          : { customMeasure: choice }
        : choice;
    const option =
      "optionId" in selected
        ? conflict.options.find((option) => option.id === selected.optionId)
        : undefined;
    const measure =
      "customMeasure" in selected ? selected.customMeasure.trim() : null;
    if (("optionId" in selected && !option) || (!option && !measure))
      throw new Error("Cal triar una opció o proposar una mesura.");
    const cost = option?.cost ?? 0;
    if (cost > state.money)
      throw new Error("No hi ha prou diners per aplicar aquesta opció.");
    const result =
      option?.action === "assembly"
        ? {
            resolution: {
              summary: "Assemblea veïnal convocada.",
              impacts: [],
              layerEffects: [],
              headline: null,
              resolved: false,
            } as Resolution,
          }
        : await this.api.resolve(
            {
              conflict: structuredClone(conflict),
              optionId: option?.id ?? null,
              customMeasure: measure,
              protagonists: structuredClone(state.protagonists),
              context: buildContext(this.engine, this.escalations()),
            },
            this.abort.signal,
          );
    if (
      this.disposed ||
      state !== this.engine.state ||
      !state.activeConflicts.some((c) => c.id === id)
    )
      return null;
    this.clock.flush();
    if (cost > state.money)
      throw new Error("No hi ha prou diners per aplicar aquesta opció.");
    const resolution = {
      ...result.resolution,
      resolved:
        option?.action === "ignore" || option?.action === "assembly"
          ? false
          : result.resolution.resolved,
    };
    const applied = applyResolution(
      state,
      conflict,
      resolution,
      this.engine.config.balance,
    );
    // Task 019: a preparation option is bought (and charged) by the engine.
    if (option?.preparationId) this.engine.buyPreparation(option.preparationId);
    else state.money -= cost;
    // Task 020: an option may stand for a policy; the engine validates and charges it as usual.
    if (option?.policyId && !state.activePolicies.some((active) => active.id === option.policyId))
      this.engine.activatePolicy(option.policyId);
    this.engine.refreshHappiness(true);
    // This event closes the decision pause. Consumers must inspect resolution.resolved before clearing alerts.
    this.bus.emit("conflictResolved", { conflictId: id, resolution: applied });
    if (option?.action === "assembly")
      this.bus.emit("assemblyOpened", { conflictId: id });
    this.check();
    return applied;
  }
  dispose(): void {
    this.disposed = true;
    clearInterval(this.timer);
    this.abort.abort();
    this.off.forEach((off) => off());
    this.cached = null;
  }
}
