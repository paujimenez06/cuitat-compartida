import type { GameState } from "../core/contracts";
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

export function computeDemand(state: GameState): Demand {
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
    residential: clamp(residential),
    commercial: clamp(
      DEMAND_EQUILIBRIUM +
        (COMMERCIAL_GAP_WEIGHT * (targetShops - shops)) /
          Math.max(targetShops, 1),
    ),
    work: clamp(
      DEMAND_EQUILIBRIUM +
        (WORK_GAP_WEIGHT * (workers - jobs)) / Math.max(workers, 1),
    ),
  };
}
