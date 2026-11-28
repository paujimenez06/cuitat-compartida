import {
  COLECTIVOS,
  type Cell,
  type ColectivoId,
  type GameState,
  type Petition,
  type Protest,
} from "../core/contracts";
import type { EventBus } from "../core/events";
import type { Engine } from "../engine";
import { populationByGroup } from "../engine/population";
import { applyImpacts } from "./effects";
import { cellKey, decision, distance, onGameTime, uniqueId } from "./shared";
import { PROTEST_DELAY_PERIODS, PROTEST_STREET_CELLS } from "./constants";

export function blockedStreetCells(state: GameState): Cell[] {
  return [
    ...new Map(
      state.protests
        .filter((p) => p.remainingGameSeconds > 0)
        .flatMap((p) => p.cells)
        .map((cell) => [cellKey(cell), { ...cell }]),
    ).values(),
  ];
}
export function isStreetBlocked(state: GameState, cell: Cell): boolean {
  return blockedStreetCells(state).some(
    (blocked) => cellKey(blocked) === cellKey(cell),
  );
}
export function isCommerceBlocked(state: GameState, cell: Cell): boolean {
  return blockedStreetCells(state).some(
    (blocked) =>
      Math.abs(blocked.x - cell.x) + Math.abs(blocked.y - cell.y) <= 1,
  );
}

export class PetitionsService {
  private readonly off: Array<() => void>;
  private readonly lowSeconds = new Map<ColectivoId, number>();
  private readonly pending = new Map<string, number>();
  private readonly ignored = new Set<string>();
  private readonly petitioned = new Set<ColectivoId>();
  constructor(
    private readonly engine: Engine,
    private readonly bus: EventBus = engine.bus,
  ) {
    this.reset();
    const clock = onGameTime(engine, bus, (seconds) => this.tick(seconds));
    this.off = [
      clock,
      bus.on("periodChanged", () => clock.flush()),
      bus.on("gameLoaded", () => this.reset()),
    ];
  }
  private periodSeconds(): number {
    return (
      this.engine.config.balance.time.daySeconds /
      this.engine.config.balance.time.periods.length
    );
  }
  private reset(): void {
    this.lowSeconds.clear();
    this.pending.clear();
    this.ignored.clear();
    this.petitioned.clear();
    for (const petition of this.engine.state.petitions) {
      if (petition.addressed) continue;
      this.petitioned.add(petition.colectivo);
      if (
        this.engine.state.decisions.some((d) =>
          d.id.startsWith(`petitionIgnored|${petition.id}:`),
        )
      )
        this.ignored.add(petition.id);
      if (
        !this.engine.state.protests.some((p) => p.petitionId === petition.id) &&
        !this.engine.state.decisions.some((d) =>
          d.id.startsWith(`protestStarted|${petition.id}:`),
        )
      )
        this.pending.set(
          petition.id,
          this.periodSeconds() * PROTEST_DELAY_PERIODS,
        );
    }
  }
  openPetition(id: ColectivoId): Petition {
    const state = this.engine.state,
      previous = state.petitions.find(
        (p) => p.colectivo === id && !p.addressed,
      );
    if (previous) {
      this.petitioned.add(id);
      return previous;
    }
    const people = populationByGroup(state)[id].reduce(
      (sum, site) => sum + site.people,
      0,
    );
    const petition: Petition = {
      id: uniqueId(state, `petition:${id}`),
      colectivo: id,
      text: "Demanem que s’escoltin les nostres necessitats i que s’acordi una millora de l’espai compartit.",
      signatures: Math.max(1, Math.ceil(people * 0.6)),
      createdDay: state.time.day,
      addressed: false,
    };
    state.petitions.push(petition);
    this.petitioned.add(id);
    this.pending.set(petition.id, this.periodSeconds() * PROTEST_DELAY_PERIODS);
    decision(
      state,
      "petitionOpened",
      "El veïnat ha presentat una recollida de signatures.",
    );
    this.bus.emit("petitionOpened", { petitionId: petition.id });
    return petition;
  }
  wasIgnored(id: string): boolean {
    return this.ignored.has(id);
  }
  respond(id: string, action: "attend" | "ignore"): boolean {
    const state = this.engine.state,
      petition = state.petitions.find((p) => p.id === id);
    if (!petition || petition.addressed) return false;
    if (action === "ignore" && this.ignored.has(id)) return false;
    const delta =
      action === "attend"
        ? this.engine.config.balance.petitions.addressedDelta
        : this.engine.config.balance.petitions.ignoredDelta;
    const impacts = applyImpacts(
      state,
      [
        {
          target: { kind: "colectivo", id: petition.colectivo },
          delta,
          memory: null,
        },
      ],
      petition.id,
      this.engine.config.balance,
    );
    const entry = decision(
      state,
      action === "attend" ? "petitionAttended" : "petitionIgnored",
      action === "attend"
        ? "S’ha atès la petició del veïnat."
        : "La petició continua sense atendre.",
      impacts,
    );
    entry.id = uniqueId(
      state,
      `${action === "attend" ? "petitionAttended" : "petitionIgnored"}|${petition.id}`,
    );
    if (action === "attend") {
      petition.addressed = true;
      this.pending.delete(id);
      state.protests = state.protests.filter(
        (protest) => protest.petitionId !== id,
      );
    } else this.ignored.add(id);
    this.engine.refreshHappiness(true);
    return true;
  }
  private startProtest(petition: Petition): void {
    const state = this.engine.state;
    if (
      petition.addressed ||
      state.protests.some((p) => p.petitionId === petition.id)
    )
      return;
    const homes = populationByGroup(state)[petition.colectivo];
    const centre =
      homes[0]?.cell ??
      state.protagonists.find((p) => p.groupIds.includes(petition.colectivo))
        ?.home ??
      state.roads[0]?.cell;
    if (!centre || !state.roads.length) return;
    const first = [...state.roads].sort(
      (a, b) =>
        distance(a.cell, centre) - distance(b.cell, centre) ||
        a.cell.y - b.cell.y ||
        a.cell.x - b.cell.x,
    )[0].cell;
    const roadKeys = new Set(state.roads.map((road) => cellKey(road.cell))),
      seen = new Set<string>(),
      queue = [first],
      cells: Cell[] = [];
    while (queue.length && cells.length < PROTEST_STREET_CELLS) {
      const cell = queue.shift()!,
        key = cellKey(cell);
      if (seen.has(key)) continue;
      seen.add(key);
      cells.push({ ...cell });
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        if (roadKeys.has(cellKey(next)) && !seen.has(cellKey(next)))
          queue.push(next);
      }
    }
    const protest: Protest = {
      id: uniqueId(state, `protest:${petition.id}`),
      petitionId: petition.id,
      colectivo: petition.colectivo,
      cells,
      remainingGameSeconds:
        this.periodSeconds() *
        this.engine.config.balance.protests.durationPeriods,
    };
    state.protests.push(protest);
    const entry = decision(
      state,
      "protestStarted",
      "Una protesta ocupa temporalment un tram de carrer.",
    );
    entry.id = uniqueId(state, `protestStarted|${petition.id}`);
    this.bus.emit("protestStarted", { protestId: protest.id });
    this.engine.refreshHappiness(true);
  }
  tick(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const threshold = this.engine.config.balance.petitions.happinessBelow;
    const duration =
      this.engine.config.balance.petitions.afterDays *
      this.engine.config.balance.time.daySeconds;
    let remaining = seconds;
    while (remaining > 1e-9) {
      const state = this.engine.state,
        population = populationByGroup(state);
      const low = COLECTIVOS.filter((id) => {
        const present =
          population[id].length > 0 ||
          state.protagonists.some((p) => p.groupIds.includes(id));
        if (!present || state.happiness.byGroup[id] >= threshold) {
          this.lowSeconds.set(id, 0);
          this.petitioned.delete(id);
          return false;
        }
        return !this.petitioned.has(id);
      });
      const deadline = Math.min(
        ...low.map((id) =>
          Math.max(0, duration - (this.lowSeconds.get(id) ?? 0)),
        ),
        ...this.pending.values(),
        ...state.protests.map((p) => Math.max(0, p.remainingGameSeconds)),
      );
      const step = Math.min(remaining, deadline);
      for (const id of low)
        this.lowSeconds.set(id, (this.lowSeconds.get(id) ?? 0) + step);
      for (const [id, left] of this.pending) this.pending.set(id, left - step);
      for (const protest of state.protests)
        protest.remainingGameSeconds -= step;
      remaining -= step;
      const protestCount = state.protests.length;
      state.protests = state.protests.filter(
        (protest) => protest.remainingGameSeconds > 1e-9,
      );
      if (state.protests.length !== protestCount)
        this.engine.refreshHappiness(true);
      for (const id of low)
        if ((this.lowSeconds.get(id) ?? 0) + 1e-9 >= duration)
          this.openPetition(id);
      for (const [id, left] of this.pending)
        if (left <= 1e-9) {
          this.pending.delete(id);
          const petition = state.petitions.find((p) => p.id === id);
          if (petition) this.startProtest(petition);
        }
      if (!Number.isFinite(deadline)) break;
    }
  }
  blockedCells(): Cell[] {
    return this.engine.config.balance.protests.blocksTraffic
      ? blockedStreetCells(this.engine.state)
      : [];
  }
  commerceBlocked(cell: Cell): boolean {
    return (
      this.engine.config.balance.protests.blocksCommerce &&
      isCommerceBlocked(this.engine.state, cell)
    );
  }
  dispose(): void {
    this.off.forEach((off) => off());
    this.lowSeconds.clear();
    this.pending.clear();
    this.ignored.clear();
    this.petitioned.clear();
  }
}
