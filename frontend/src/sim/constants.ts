/** Provisional tuning for integrator migration into config. All durations use game seconds. */
export const WORKER_RATIO = 0.35;
export const DEMAND_EQUILIBRIUM = 50;
export const RESIDENTIAL_JOB_WEIGHT = 25;
export const RESIDENTIAL_HAPPINESS_WEIGHT = 0.5;
export const RESIDENTS_PER_SHOP = 25;
export const COMMERCIAL_GAP_WEIGHT = 100;
export const WORK_GAP_WEIGHT = 100;
// The task also requires initial R > 50, although its formula yields 11.
export const STARTER_POPULATION_LIMIT = 50;
export const STARTER_RESIDENTIAL_FLOOR = 58;
export const ZONE_ROAD_DISTANCE = 2;
export const GROWTH_INTERVAL = 4;
export const GROWTH_DEMAND_THRESHOLD = 50;
export const DEMAND_PER_ADDITIONAL_BUILDING = 15;
export const MAX_NEW_BUILDINGS_PER_TYPE = 3;
export const RESIDENTIAL_MIN_RESIDENTS = 4;
export const RESIDENTIAL_MAX_RESIDENTS = 6;
export const COMMERCIAL_JOBS = 4;
export const WORK_JOBS = 12;
export const INITIAL_SATISFACTION = 60;
export const DENSIFY_SATISFACTION_THRESHOLD = 70;
export const DENSIFY_DEMAND_THRESHOLD = 60;
export const DENSIFY_AFTER_DAYS = 1;
export const REOCCUPY_SATISFACTION_THRESHOLD = 50;
export const EPSILON = 1e-9;
