import balanceData from "./balance.json";
import catalogData from "./catalog.json";
import colectivosData from "./colectivos.json";
import milestonesData from "./milestones.json";
import policiesData from "./policies.json";
import protagonistsData from "./protagonists.json";
import conflictsData from "./scripted-conflicts.json";
import mapData from "./map.json";
import realMapData from "./map-real.json";
import eventsData from "./events.json";
import monumentsData from "./monuments.json";
import missionsData from "./missions.json";
import type {
  BalanceConfig,
  CatalogItem,
  Cell,
  ColectivoProfile,
  Conflict,
  FestivalEvent,
  Mission,
  MapData,
  Milestone,
  Policy,
  Protagonist,
} from "../core/contracts";

// JSON imports widen string literals. Runtime config tests validate every field
// against the mirrored Pydantic contracts in addition to these typed exports.
export const balance = balanceData as BalanceConfig;
/**
 * Task 016: monuments join the catalog in their own tab. The Castell de Gardeny is already on the map
 * as a landmark, so it is not offered again.
 */
export const catalog = [
  ...(catalogData as CatalogItem[]),
  ...(monumentsData as CatalogItem[]).filter(item => item.id !== "castell_gardeny")
    .map(item => ({ ...item, category: "monuments" as const })),
] as CatalogItem[];
export const colectivos = colectivosData as ColectivoProfile[];
export const milestones = milestonesData as Milestone[];
export const policies = policiesData as Policy[];
// Each protagonist has different relationship keys, so TypeScript infers a union: cast via unknown (validated by tests).
/**
 * Which map the game runs on. The game always starts on the classic hand-made map. `?lleida` opens the team's
 * private demo: la Lleida real (map-real.json, generated from the real city by scripts/lleida-real/build-game-map.mjs)
 * drawn over the 3D model of the real city. `?lleida` starts with the whole real city, `?lleida=poble` with the
 * village. Presentation mode (`?presenta`, `?tutorial`) also runs on it. The jury demo save (`?demo`) and the
 * tests (no browser) always use the classic map.
 */
const params = typeof location === "undefined" ? null : new URLSearchParams(location.search);
export const mapMode: "real" | "classic" =
  params && (params.has("lleida") || params.has("presenta") || params.has("tutorial")) && !params.has("demo") ? "real" : "classic";
/** Real-Lleida demo only: start with every real street and building snapped to the grid. */
export const realWholeCity = mapMode === "real" && params?.get("lleida") !== "poble";
const real = realMapData as unknown as MapData & { remap: Record<string, Cell | null> };
/** Cells written for the classic map (homes, workplaces, conflict and festival spots) moved to their real place. */
function remapCells<T>(value: T): T {
  if (mapMode !== "real") return value;
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (Number.isInteger(o.x) && Number.isInteger(o.y) && Object.keys(o).length === 2) return real.remap[`${o.x},${o.y}`] ?? o;
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, walk(x)]));
    }
    return v;
  };
  return walk(value) as T;
}

export const protagonists = remapCells(protagonistsData) as unknown as Protagonist[];
export const scriptedConflicts = remapCells(conflictsData) as Conflict[];
export const map = (mapMode === "real" ? (({ remap: _remap, ...rest }) => rest)(real) : mapData) as MapData;
export const events = remapCells(eventsData) as FestivalEvent[];
export const missions = missionsData as Mission[];
