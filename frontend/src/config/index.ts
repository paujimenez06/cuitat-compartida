import balanceData from "./balance.json";
import catalogData from "./catalog.json";
import colectivosData from "./colectivos.json";
import milestonesData from "./milestones.json";
import policiesData from "./policies.json";
import protagonistsData from "./protagonists.json";
import conflictsData from "./scripted-conflicts.json";
import mapData from "./map.json";
import eventsData from "./events.json";
import monumentsData from "./monuments.json";
import missionsData from "./missions.json";
import type {
  BalanceConfig,
  CatalogItem,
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
export const protagonists = protagonistsData as unknown as Protagonist[];
export const scriptedConflicts = conflictsData as Conflict[];
export const map = mapData as MapData;
export const events = eventsData as FestivalEvent[];
export const missions = missionsData as Mission[];
