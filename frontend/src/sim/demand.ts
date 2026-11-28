import type { GameState, LandBalance } from "../core/contracts";
import { balance } from "../config";
import {
  COMMERCIAL_GAP_WEIGHT,
  DEMAND_EQUILIBRIUM,
  RESIDENTIAL_HAPPINESS_WEIGHT,
  RESIDENTIAL_JOB_WEIGHT,
  RESIDENTS_PER_SHOP,
  STARTER_POPULATION_LIMIT,
  STARTER_RESIDENTIAL_FLOOR,
  WORKER_RATIO,
  WORK_GAP_WEIGHT,
} from "./constants";
import type { Demand } from "./types";

const clamp = (value: number): number => Math.max(0, Math.min(100, value));

/** Task 020: each tax point above the default lowers that zone's demand (and below it, raises it). */
function taxShift(state: GameState, zone: "residential" | "commercial" | "work", taxes: LandBalance["taxes"]): number {
  return -((state.taxes?.[zone] ?? taxes.default) - taxes.default) * taxes.demandPerPoint;
}

export function computeDemand(state: GameState, taxes: LandBalance["taxes"] = balance.land.taxes): Demand {
  const residents = state.buildings.reduce(
    (sum, building) => sum + building.residents,
    0,
  );
  const workers = WORKER_RATIO * residents;
  const workplaces = state.buildings.filter(
    (building) => building.zone === "commercial" || building.zone === "work",
  );
  const jobs = workplaces.reduce(
    (sum, building) => sum + building.jobs * building.occupancy,
    0,
  );
  const shops = workplaces.filter(
    (building) => building.zone === "commercial",
  ).length;
  const targetShops = residents / RESIDENTS_PER_SHOP;
  let residential =
    DEMAND_EQUILIBRIUM +
    (RESIDENTIAL_JOB_WEIGHT * (jobs - workers)) / Math.max(workers, 1) +
    RESIDENTIAL_HAPPINESS_WEIGHT *
      (state.happiness.general - DEMAND_EQUILIBRIUM);
  if (
    // The starting village keeps a gentle pull so it can reach Vila; afterwards jobs drive growth.
    state.milestone === "poble" &&
    residents > 0 &&
    residents <= STARTER_POPULATION_LIMIT * 4
  ) {
    residential = Math.max(STARTER_RESIDENTIAL_FLOOR, residential);
  }
  return {
    residential: clamp(residential + taxShift(state, "residential", taxes)),
    commercial: clamp(
      DEMAND_EQUILIBRIUM +
        (COMMERCIAL_GAP_WEIGHT * (targetShops - shops)) /
          Math.max(targetShops, 1) +
        taxShift(state, "commercial", taxes),
    ),
    work: clamp(
      DEMAND_EQUILIBRIUM +
        (WORK_GAP_WEIGHT * (workers - jobs)) / Math.max(workers, 1) +
        taxShift(state, "work", taxes),
    ),
  };
}
