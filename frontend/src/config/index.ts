import balanceData from "./balance.json";
import catalogData from "./catalog.json";
import colectivosData from "./colectivos.json";
import milestonesData from "./milestones.json";
import policiesData from "./policies.json";
import protagonistsData from "./protagonists.json";
import conflictsData from "./scripted-conflicts.json";
import mapData from "./map.json";
import type {
  BalanceConfig,
  CatalogItem,
  ColectivoProfile,
  Conflict,
  MapData,
  Milestone,
  Policy,
  Protagonist,
} from "../core/contracts";

// JSON imports widen string literals. Runtime config tests validate every field
// against the mirrored Pydantic contracts in addition to these typed exports.
export const balance = balanceData as BalanceConfig;
export const catalog = catalogData as CatalogItem[];
export const colectivos = colectivosData as ColectivoProfile[];
export const milestones = milestonesData as Milestone[];
export const policies = policiesData as Policy[];
export const protagonists = protagonistsData as Protagonist[];
export const scriptedConflicts = conflictsData as Conflict[];
export const map = mapData as MapData;
