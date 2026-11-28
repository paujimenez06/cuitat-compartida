import type {
  Cell,
  CivicIncident,
  Conflict,
  DecisionRecord,
  IncidentResponse,
  IncidentType,
  LayerValues,
  Resolution,
} from "../core/contracts";
import type { EventBus } from "../core/events";
import type { Engine } from "../engine";
import { canPlaceItem, inBounds, sidewalkSpot } from "../engine/grid";
import type { Side } from "../core/contracts";
import { sampleLayers } from "../engine/layers";
import { milestones } from "../config";
import { applyResolution } from "./effects";
import {
  cellKey,
  clamp,
  decision,
  distance,
  nextRandom,
  onGameTime,
  uniqueId,
  type GameTimeSubscription,
} from "./shared";
import {
  EDUCATION_COST,
  EDUCATION_PERIODS,
  ESCALATE_AFTER,
  INCIDENT_INFRASTRUCTURE,
  INCIDENT_TITLES,
  INCIDENT_ZONE_SIZE,
  MAX_ACTIVE_INCIDENTS,
  RESPONSE_GROUP_EFFECTS,
} from "./constants";

export interface IncidentActionResult {
  ok: boolean;
  resolved: boolean;
  pending?: boolean;
  reason?: string;
  resolution?: Resolution;
}
const TYPES = Object.keys(INCIDENT_TITLES) as IncidentType[];
const RESPONSES: IncidentResponse[] = [
  "sanction",
  "educate",
  "infrastructure",
  "ignore",
];

export function incidentProbability(
  type: IncidentType,
  layers: LayerValues,
  night: boolean,
  weekend: boolean,
  commercial: boolean,
  home: boolean,
  hasInfrastructure: boolean,
): number {
  const value =
    type === "litter"
      ? 0.05 +
        ((100 - layers.cleanliness) / 100) * 0.45 +
        (night ? 0.15 : 0) +
        (commercial ? 0.15 : 0)
      : type === "dog_fouling"
        ? (home ? 0.25 : 0.03) - (hasInfrastructure ? 0.22 : 0)
        : type === "graffiti"
          ? 0.03 +
            ((100 - layers.light) / 100) * (night ? 0.35 : 0.05) +
            ((100 - layers.activity) / 100) * 0.2
          : type === "parked_scooters"
            ? 0.03 +
              (layers.activity / 100) * 0.35 -
              (hasInfrastructure ? 0.3 : 0)
            : night && commercial && home
              ? 0.1 + (layers.noise / 100) * 0.3 + (weekend ? 0.2 : 0)
              : 0;
  return clamp(value, 0, 0.85);
}

export class IncidentsService {
  private readonly off: Array<() => void>;
  private readonly clock: GameTimeSubscription;
  private readonly education = new Map<string, number>();
  private readonly occurrences = new Map<
    string,
    { type: IncidentType; cell: Cell; count: number }
  >();
  constructor(
    private readonly engine: Engine,
    private readonly bus: EventBus = engine.bus,
  ) {
    this.reset();
    this.clock = onGameTime(engine, bus, (seconds) => this.tick(seconds));
    this.off = [
      bus.on("periodChanged", () => {
        this.clock.flush();
        this.generate();
      }),
      this.clock,
      bus.on("gameLoaded", () => this.reset()),
    ];
  }
  private zoneKey(type: IncidentType, cell: Cell): string {
    return `${type}|${Math.floor(cell.x / INCIDENT_ZONE_SIZE)}|${Math.floor(cell.y / INCIDENT_ZONE_SIZE)}`;
  }
  private reset(): void {
    this.education.clear();
    this.occurrences.clear();
    for (const entry of this.engine.state.decisions) {
      const match = /^incident-open\|([^|]+)\|(\d+)\|(\d+):/.exec(entry.id);
      if (!match || !TYPES.includes(match[1] as IncidentType)) continue;
      const type = match[1] as IncidentType,
        cell = {
          x: Number(match[2]) * INCIDENT_ZONE_SIZE,
          y: Number(match[3]) * INCIDENT_ZONE_SIZE,
        };
      const key = this.zoneKey(type, cell),
        before = this.occurrences.get(key);
      this.occurrences.set(key, {
        type,
        cell,
        count: (before?.count ?? 0) + 1,
      });
    }
  }
  recordOccurrence(type: IncidentType, cell: Cell): CivicIncident | null {
    const state = this.engine.state;
    if (!inBounds(this.engine.map, cell)) return null;
    const key = this.zoneKey(type, cell);
    const existing = state.incidents.find(
      (incident) => this.zoneKey(incident.type, incident.cell) === key,
    );
    if (!existing && state.incidents.length >= MAX_ACTIVE_INCIDENTS)
      return null;
    const previous = this.occurrences.get(key),
      count = (previous?.count ?? 0) + 1;
    this.occurrences.set(key, { type, cell: { ...cell }, count });
    state.decisions.push({
      id: uniqueId(state, `incident-open|${key}`),
      day: state.time.day,
      kind: "incidentOpened",
      summary: `${INCIDENT_TITLES[type]}: s’ha detectat una incidència a l’espai compartit.`,
      impacts: [],
    });
    const incident = existing ?? {
      id: uniqueId(state, `incident:${type}`),
      type,
      cell: { ...cell },
      description: "",
      responses: [...RESPONSES],
    };
    incident.description = `${INCIDENT_TITLES[type]}. Cal cuidar aquest espai entre tothom.${count > 1 ? ` S’ha repetit ${count} vegades a la mateixa zona.` : ""}`;
    if (!existing) state.incidents.push(incident);
    this.bus.emit("incidentOpened", structuredClone(incident));
    return incident;
  }
  generate(): CivicIncident[] {
    const state = this.engine.state,
      grid = this.engine.computeLayers();
    const candidates = [
      ...new Map(
        (state.roads.length
          ? state.roads.map((road) => road.cell)
          : state.buildings.filter((b) => b.residents > 0).map((b) => b.cell)
        ).map((cell) => [cellKey(cell), cell]),
      ).values(),
    ];
    const night =
        state.time.period === "nit" || state.time.period === "matinada",
      weekend = this.engine.config.balance.time.weekendDays.includes(
        state.time.dayOfWeek,
      );
    const opened: CivicIncident[] = [];
    for (const type of TYPES) {
      const available = candidates.filter(
        (cell) =>
          state.incidents.length < MAX_ACTIVE_INCIDENTS ||
          state.incidents.some(
            (incident) =>
              this.zoneKey(incident.type, incident.cell) ===
              this.zoneKey(type, cell),
          ),
      );
      const ranked = available
        .map((cell) => {
          const layers = sampleLayers(grid, [cell]);
          const commercial =
            state.buildings.some(
              (b) =>
                b.zone === "commercial" &&
                b.occupancy > 0 &&
                distance(b.cell, cell) <= 3,
            ) ||
            state.items.some(
              (item) =>
                item.itemId === "terrace" && distance(item.cell, cell) <= 3,
            );
          const home = state.buildings.some(
            (b) => b.residents > 0 && distance(b.cell, cell) <= 3,
          );
          const infrastructure = state.items.some(
            (item) =>
              item.itemId === INCIDENT_INFRASTRUCTURE[type] &&
              distance(item.cell, cell) <= 3,
          );
          return {
            cell,
            probability: incidentProbability(
              type,
              layers,
              night,
              weekend,
              commercial,
              home,
              infrastructure,
            ),
          };
        })
        .sort(
          (a, b) =>
            b.probability - a.probability ||
            a.cell.y - b.cell.y ||
            a.cell.x - b.cell.x,
        );
      const candidate = ranked[0];
      if (candidate && nextRandom(state) < candidate.probability) {
        const incident = this.recordOccurrence(type, candidate.cell);
        if (incident) opened.push(incident);
      }
    }
    return opened;
  }
  getEscalations(): DecisionRecord[] {
    return [...this.occurrences.entries()]
      .filter(([, entry]) => entry.count >= ESCALATE_AFTER)
      .map(([key, entry]) => ({
        id: `incident-escalation:${key}`,
        day: this.engine.state.time.day,
        kind: "incidentEscalation",
        summary: `${INCIDENT_TITLES[entry.type]} s’ha repetit ${entry.count} vegades a la zona de la casella (${entry.cell.x}, ${entry.cell.y}). Cal valorar un conflicte de convivència.`,
        impacts: [],
      }));
  }
  private infrastructureCell(incident: CivicIncident): { cell: Cell; side?: Side } | null {
    const item = this.engine.config.catalog.find(
      (item) => item.id === INCIDENT_INFRASTRUCTURE[incident.type],
    );
    if (!item) return null;
    if (item.placement === "sidewalk") {
      // Street furniture (bins, lamps, scooter parking) goes on the nearest free sidewalk.
      const roads = [...this.engine.state.roads].sort(
        (a, b) => distance(a.cell, incident.cell) - distance(b.cell, incident.cell) || a.cell.y - b.cell.y || a.cell.x - b.cell.x,
      );
      for (const road of roads.slice(0, 40)) {
        const { spot } = sidewalkSpot(this.engine.map, this.engine.state.roads, this.engine.state.items, this.engine.config.catalog, road.cell);
        if (spot) return spot;
      }
      return null;
    }
    const cells: Cell[] = [];
    for (let dy = -6; dy <= 6; dy++)
      for (let dx = -6; dx <= 6; dx++)
        cells.push({ x: incident.cell.x + dx, y: incident.cell.y + dy });
    cells.sort(
      (a, b) =>
        distance(a, incident.cell) - distance(b, incident.cell) ||
        a.y - b.y ||
        a.x - b.x,
    );
    const cell = cells.find(
      (cell) =>
        canPlaceItem(this.engine.map, this.engine.state.roads, this.engine.state.items, cell, item, this.engine.config.catalog) &&
        !this.engine.state.buildings.some(
          (b) => b.cell.x >= cell.x && b.cell.x < cell.x + item.size.width && b.cell.y >= cell.y && b.cell.y < cell.y + item.size.height,
        ),
    );
    return cell ? { cell } : null;
  }
  respond(id: string, response: IncidentResponse): IncidentActionResult {
    this.clock.flush();
    const state = this.engine.state,
      incident = state.incidents.find((entry) => entry.id === id);
    if (!incident || !incident.responses.includes(response))
      return {
        ok: false,
        resolved: false,
        reason: "La incidència ja no està disponible.",
      };
    if (response === "educate") {
      if (this.education.has(id))
        return { ok: true, resolved: false, pending: true };
      if (state.money < EDUCATION_COST)
        return {
          ok: false,
          resolved: false,
          reason: "No hi ha prou diners per a l’acció educativa.",
        };
      state.money -= EDUCATION_COST;
      this.education.set(
        id,
        (this.engine.config.balance.time.daySeconds /
          this.engine.config.balance.time.periods.length) *
          EDUCATION_PERIODS,
      );
      decision(
        state,
        "incidentEducation",
        "S’ha iniciat una acció educativa a l’espai compartit.",
      );
      return { ok: true, resolved: false, pending: true };
    }
    if (response === "infrastructure") {
      const item = this.engine.config.catalog.find(
        (item) => item.id === INCIDENT_INFRASTRUCTURE[incident.type],
      );
      if (
        item &&
        milestones.findIndex((m) => m.id === item.unlockMilestone) >
          milestones.findIndex((m) => m.id === state.milestone)
      )
        return {
          ok: false,
          resolved: false,
          reason: "Aquesta infraestructura encara no està desbloquejada.",
        };
      if (!item || state.money < item.cost)
        return {
          ok: false,
          resolved: false,
          reason: "No hi ha prou diners per a la infraestructura.",
        };
      const spot = this.infrastructureCell(incident);
      if (!spot || !this.engine.buyItem(item.id, spot.cell, spot.side))
        return {
          ok: false,
          resolved: false,
          reason: "Cal una casella lliure al costat d’un carrer.",
        };
    }
    this.education.delete(id);
    return this.finish(incident, response);
  }
  private finish(
    incident: CivicIncident,
    response: IncidentResponse,
  ): IncidentActionResult {
    const state = this.engine.state,
      resolved = response !== "ignore";
    const impacts = Object.entries(RESPONSE_GROUP_EFFECTS[response]).map(
      ([id, delta]) => ({
        target: {
          kind: "colectivo" as const,
          id: id as keyof typeof state.groupModifiers,
        },
        delta: delta!,
        memory: null,
      }),
    );
    const labels = {
      sanction: "S’ha sancionat la conducta i s’ha atès la incidència.",
      educate: "L’acció educativa ha acabat; continuem cuidant l’espai.",
      infrastructure: "S’ha reforçat la infraestructura de l’espai compartit.",
      ignore: "La incidència continua pendent i les molèsties s’acumulen.",
    };
    const cause: Conflict = {
      id: uniqueId(state, `civic:${incident.id}:${response}`),
      title: INCIDENT_TITLES[incident.type],
      description: incident.description,
      cell: { ...incident.cell },
      protagonistIds: [],
      groupIds: Object.keys(
        RESPONSE_GROUP_EFFECTS[response],
      ) as Conflict["groupIds"],
      severity: 1,
      options: RESPONSES.map((id) => ({
        id,
        text:
          id === "sanction"
            ? "Sancionar"
            : id === "educate"
              ? "Educar"
              : id === "infrastructure"
                ? "Infraestructura"
                : "Ignorar",
        cost: 0,
        action: id === "ignore" ? "ignore" : "measure",
      })),
    };
    const resolution = applyResolution(
      state,
      cause,
      {
        summary: labels[response],
        impacts,
        headline: null,
        resolved,
        layerEffects: [
          {
            layer: incident.type === "night_shouting" ? "noise" : "cleanliness",
            center: { ...incident.cell },
            radius: 2,
            delta:
              incident.type === "night_shouting"
                ? resolved
                  ? -5
                  : 3
                : resolved
                  ? 6
                  : -3,
            periods: ["mati", "tarda", "nit", "matinada"],
          },
        ],
      },
      this.engine.config.balance,
    );
    if (resolved) {
      state.incidents = state.incidents.filter(
        (entry) => entry.id !== incident.id,
      );
      this.bus.emit("incidentResolved", { incidentId: incident.id, response });
    }
    this.engine.refreshHappiness(true);
    return { ok: true, resolved, resolution };
  }
  tick(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    for (const [id, remaining] of this.education) {
      const next = remaining - seconds;
      if (next > 1e-9) {
        this.education.set(id, next);
        continue;
      }
      this.education.delete(id);
      const incident = this.engine.state.incidents.find(
        (entry) => entry.id === id,
      );
      if (incident) this.finish(incident, "educate");
    }
  }
  dispose(): void {
    this.off.forEach((off) => off());
    this.education.clear();
    this.occurrences.clear();
  }
}
