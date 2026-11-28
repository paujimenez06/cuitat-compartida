import type {
  BalanceConfig,
  Building,
  CatalogItem,
  ZoneType,
} from "../core/contracts";

export type Demand = Record<ZoneType, number>;
export interface SimConfig {
  balance: BalanceConfig;
  catalog: readonly CatalogItem[];
}
export interface GrowthChanges {
  created: Building[];
  densified: Building[];
  emptied: Building[];
  reoccupied: Building[];
}
