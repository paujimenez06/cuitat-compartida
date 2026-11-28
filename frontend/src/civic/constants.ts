import type { ColectivoDeltas, IncidentType } from "../core/contracts";

export const GROUP_RECOVERY_PER_GAME_SECOND = 0.02;
export const MEMORY_LIMIT = 10;
export const MAX_LAYER_RADIUS = 8;
export const MAX_ACTIVE_INCIDENTS = 3;
export const INCIDENT_ZONE_SIZE = 4;
export const ESCALATE_AFTER = 3;
export const EDUCATION_COST = 40;
export const EDUCATION_PERIODS = 1;
export const PROTEST_DELAY_PERIODS = 1;
export const PROTEST_STREET_CELLS = 3;
export const INCIDENT_TITLES: Record<IncidentType, string> = {
  litter: "Brossa fora del contenidor",
  dog_fouling: "Excrements a la vorera",
  graffiti: "Pintades a l’espai públic",
  parked_scooters: "Patinets al mig del pas",
  night_shouting: "Crits de matinada",
};
export const INCIDENT_ICONS: Record<IncidentType, string> = {
  litter: "🗑️",
  dog_fouling: "💩",
  graffiti: "🎨",
  parked_scooters: "🛴",
  night_shouting: "🔊",
};
export const INCIDENT_INFRASTRUCTURE: Record<IncidentType, string> = {
  litter: "bin",
  dog_fouling: "dog_park",
  graffiti: "streetlight",
  parked_scooters: "scooter_parking",
  night_shouting: "civic_center",
};
export const RESPONSE_GROUP_EFFECTS: Record<
  "sanction" | "educate" | "infrastructure" | "ignore",
  ColectivoDeltas
> = {
  sanction: { joves: -3, nouvinguts: -2, comerciants: 2 },
  educate: { joves: 2, families: 1, nouvinguts: 2 },
  infrastructure: { mobilitat_reduida: 3, families: 2, dones_nit: 1 },
  ignore: { families: -2, gent_gran: -2, comerciants: -1 },
};
