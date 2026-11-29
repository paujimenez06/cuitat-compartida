/** Shared contracts. Coordinates are grid cells, never world coordinates. */
export type Franja = "mati" | "tarda" | "nit" | "matinada";
export type Speed = 0 | 1 | 2 | 4;
export type ColectivoId = "joves" | "gent_gran" | "families" | "comerciants" | "dones_nit" | "mobilitat_reduida" | "nouvinguts" | "estudiants";
export type LayerId = "noise" | "light" | "activity" | "cleanliness" | "accessibility" | "traffic";
/** Economy layers (task 020): computed by engine/land.ts, drawn like any other heatmap (0–100). */
export type EconomyLayerId = "landValue" | "wealth";
export type MapLayerId = LayerId | EconomyLayerId;
/** Household wealth of a residential building. It comes only from the player's decisions (wages, land value, rent), never from a district name. */
export type Wealth = "baixa" | "mitjana" | "alta";
export type NeedId = "quiet" | "safety" | "activity" | "accessibility" | "cleanliness" | "mobility";
export type TileType = "grass" | "water" | "road" | "bridge" | "hill" | "park" | "building" | "zone";
export type RoadType = "carrer" | "avinguda" | "vianants";
export type CatalogCategory = "roads" | "zones" | "services" | "furniture" | "transport" | "policies" | "monuments";
export type ZoneType = "residential" | "commercial" | "work";
export type MilestoneId = "poble" | "vila" | "ciutat_petita" | "ciutat" | "capital";
export type IndicatorId = "coexistence" | "perceivedSafety" | "noise" | "cleanliness" | "mobility" | "inclusion" | "publicSpaceUse" | "activity" | "cost";
export type IncidentResponse = "sanction" | "educate" | "infrastructure" | "ignore";
export type IncidentType = "litter" | "dog_fouling" | "graffiti" | "parked_scooters" | "night_shouting";
export type AssemblyStance = "accepta" | "negocia" | "rebutja";
export type AssemblyOutcome = "consens" | "majoria" | "sense_acord";
export type ResponseSource = "ai" | "fallback" | "demo";
export type Emotion = "happy" | "angry" | "worried" | "hopeful" | "neutral";
export type OptionAction = "measure" | "assembly" | "ignore";
export type WalkFeeling = "safe" | "unsafe" | "comfortable";
export type DensityLevel = 1 | 2 | 3;
export const COLECTIVOS = ["joves", "gent_gran", "families", "comerciants", "dones_nit", "mobilitat_reduida", "nouvinguts", "estudiants"] as const satisfies readonly ColectivoId[];
export const CATALOG_CATEGORY_LABELS: Record<CatalogCategory, string> = { roads: "Carrers", zones: "Zones", services: "Serveis", furniture: "Mobiliari", transport: "Transport", policies: "Polítiques", monuments: "Monuments" };
export type NeedWeights = Record<NeedId, number>;
export type ColectivoScores = Record<ColectivoId, number>;
export type CityIndicators = Record<IndicatorId, number>;
export type LayerValues = Record<LayerId, number>;
export type ColectivoDeltas = Partial<Record<ColectivoId, number>>;
export type IndicatorDeltas = Partial<Record<IndicatorId, number>>;
export type ImpactTarget = { kind: "protagonist"; id: string } | { kind: "colectivo"; id: ColectivoId };
export type PolicyScope = { kind: "city" } | { kind: "cells"; cells: Cell[] };
export type Perspective = { kind: "protagonist"; id: string } | { kind: "colectivo"; id: ColectivoId };

export interface Cell {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Road {
  cell: Cell;
  type: RoadType;
  bikeLane: boolean;
}

export interface Zone {
  cell: Cell;
  type: ZoneType;
}

/** A side of a cell: which street a building faces, or which sidewalk an item stands on. */
export type Side = "n" | "s" | "e" | "w";

export interface Building {
  uid: string;
  cell: Cell;
  zone: ZoneType;
  density: DensityLevel;
  /** Street the façade faces (always a road touching the cell). Render infers it if missing. */
  facing?: Side;
  /** Stable per-building seed for visual variety (archetype, colours, roof). Render derives it from uid if missing. */
  variant?: number;
  /** Residential only (task 020). Missing on old saves: engine assigns it. */
  wealth?: Wealth;
  residents: number;
  jobs: number;
  occupancy: number;
  satisfaction: number;
}

export interface Landmark {
  id: string;
  name: string;
  cell: Cell;
  size: Size;
}

/** A named area of the map (e.g. Centre Històric, Cappont). */
export interface District {
  id: string;
  name: string;
  /** "a" = bank where the game starts; "b" = far bank, reachable only by bridge. */
  bank: "a" | "b";
  cells: Array<Cell>;
}

/** Fractional grid coordinates, used for smooth curves and moving agents. */
export interface GridPoint {
  x: number;
  y: number;
}

export interface MapData {
  width: number;
  height: number;
  tiles: Array<TileType>;
  initialRoads: Array<Road>;
  initialBuildings: Array<Building>;
  initialItems: Array<PlacedItem>;
  landmarks: Array<Landmark>;
  districts: Array<District>;
  /** River centre line, drawn as a smooth curve; water tiles stay the logical truth. */
  riverPath: Array<GridPoint>;
  /** Task 028: initial camera. `target` in (fractional) cell coordinates; `zoom` is magnification (1 = mid distance). */
  camera?: MapCamera;
}

export interface MapCamera {
  target: [number, number];
  zoom: number;
}

export interface CatalogLayerEffect {
  layer: LayerId;
  delta: number;
  radius: number;
  periods: Array<Franja>;
}

export interface CatalogItem {
  id: string;
  name: string;
  category: CatalogCategory;
  cost: number;
  maintenancePerSecond: number;
  incomePerSecond: number;
  unlockMilestone: MilestoneId;
  size: Size;
  radius: number;
  effects: Array<CatalogLayerEffect>;
  requiresRoad: boolean;
  roadType: RoadType | null;
  bikeLane: boolean;
  zoneType: ZoneType | null;
  incomeDuringEventsOnly: boolean;
  /** "sidewalk": placed on a road cell, on one of its sidewalks, without using land. Default "land". */
  /** "junction" (task 037): on a road junction cell of 3–4 vehicle streets (traffic lights). */
  placement?: "land" | "sidewalk" | "junction";
  /** Task 016: a unique monument (config/monuments.json, Gemini G1): only one of each in the city. */
  landmark?: boolean;
  description?: string;
}

export interface PlacedItem {
  uid: string;
  itemId: string;
  /** Land cell for "land" items; the road cell for "sidewalk" items. */
  cell: Cell;
  /** Sidewalk items only: which side of the road cell they stand on (max. 2 items per road cell, one per side). */
  side?: Side;
}

export interface GameTime {
  /** Zero-based game day; day 0 is Monday. */
  day: number;
  /** Monday = 0, Sunday = 6. */
  dayOfWeek: number;
  /** Fraction in [0, 1]. */
  dayProgress: number;
  period: Franja;
  speed: Speed;
}

export interface ColectivoProfile {
  id: ColectivoId;
  name: string;
  weights: NeedWeights;
}

export interface RoutineEntry {
  period: Franja;
  destination: string;
  cell: Cell | null;
}

export interface MemoryEntry {
  id: string;
  day: number;
  text: string;
  modifier: number;
  causeId: string | null;
}

export interface Protagonist {
  id: string;
  name: string;
  age: number;
  groupIds: Array<ColectivoId>;
  home: Cell;
  work: Cell | null;
  routine: Array<RoutineEntry>;
  needs: NeedWeights;
  personality: string;
  relationships: Record<string, string>;
  memory: Array<MemoryEntry>;
  satisfaction: number;
  aiModifier: number;
  unlockMilestone: MilestoneId;
}

export interface HappinessSnapshot {
  general: number;
  byGroup: ColectivoScores;
  byProtagonist: Record<string, number>;
}

export interface Impact {
  target: ImpactTarget;
  delta: number;
  memory: string | null;
}

export interface LayerEffect {
  layer: LayerId;
  center: Cell;
  radius: number;
  delta: number;
  periods: Array<Franja>;
}

export interface PolicyEffects {
  layers: Array<CatalogLayerEffect>;
  groupDeltas: ColectivoDeltas;
  indicatorDeltas: IndicatorDeltas;
  incidentMultiplier: number;
  delayDays: number;
}

export interface Policy {
  id: string;
  name: string;
  costPerMinute: number;
  incomePerMinute: number;
  unlockMilestone: MilestoneId;
  effects: PolicyEffects;
  /** Task 020: housing policies. `rentMultiplier` scales every rent; `lowIncomeSupport` adds to the income index of "baixa" households. */
  economy?: { rentMultiplier?: number; lowIncomeSupport?: number };
  weekdays: number[];
  periods: Franja[];
}

export interface ActivePolicy {
  id: string;
  scope: PolicyScope;
}

export interface ConflictOption {
  id: string;
  text: string;
  cost: number;
  action: OptionAction;
  /** Task 020: choosing this option also activates this policy (engine validates it and charges it as usual). */
  policyId?: string;
  /** Task 019: choosing this option buys this festival preparation (its cost is the option cost). */
  preparationId?: string;
}

export interface Conflict {
  id: string;
  title: string;
  description: string;
  cell: Cell;
  protagonistIds: Array<string>;
  groupIds: Array<ColectivoId>;
  severity: number;
  options: Array<ConflictOption>;
}

export interface Resolution {
  summary: string;
  impacts: Array<Impact>;
  layerEffects: Array<LayerEffect>;
  headline: string | null;
  resolved: boolean;
}

export interface ResolvedConflict {
  conflict: Conflict;
  resolution: Resolution;
  day: number;
}

export interface CivicIncident {
  id: string;
  type: IncidentType;
  cell: Cell;
  description: string;
  responses: Array<IncidentResponse>;
}

export interface Petition {
  id: string;
  colectivo: ColectivoId;
  text: string;
  signatures: number;
  createdDay: number;
  addressed: boolean;
}

export interface Protest {
  id: string;
  petitionId: string;
  colectivo: ColectivoId;
  cells: Array<Cell>;
  remainingGameSeconds: number;
}

export interface AssemblyMessage {
  protagonistId: string;
  text: string;
  stance: AssemblyStance | null;
}

export interface AssemblyProposal {
  id: string;
  text: string;
}

export interface DecisionRecord {
  id: string;
  day: number;
  kind: string;
  summary: string;
  impacts: Array<Impact>;
}

export interface LayerSample {
  cell: Cell;
  values: LayerValues;
}

export interface CityContext {
  time: GameTime;
  milestone: MilestoneId;
  population: number;
  money: number;
  indicators: CityIndicators;
  happiness: HappinessSnapshot;
  layerSamples: Array<LayerSample>;
  recentDecisions: Array<DecisionRecord>;
  activeConflicts: Array<Conflict>;
}

export interface LayerChange {
  cell: Cell;
  before: LayerValues;
  after: LayerValues;
}

/**
 * Task 031 (transparency): where an AI text comes from and what the request carried, shown under "Per què?".
 * Frontend only (never sent to the backend). The AI never changes numbers: the engine computes them.
 */
export interface AiProvenance {
  source: ResponseSource;
  /** Up to three layer values the request carried near the place (0–100), most extreme first. */
  layers: Array<{ layer: LayerId; value: number }>;
  /** The decision or change that triggered the text, in words, if any. */
  decision: string | null;
  groups: ColectivoId[];
}

export interface Reaction {
  protagonistId: string;
  phrase: string;
  emotion: Emotion;
  memoryModifier: number;
  memory: string | null;
}

export interface ReactionsRequest {
  protagonists: Array<Protagonist>;
  change: string;
  layerChanges: Array<LayerChange>;
  time: GameTime;
}

export interface ReactionsResponse {
  reactions: Array<Reaction>;
  source: ResponseSource;
}

export interface DirectorRequest {
  context: CityContext;
  protagonists: Array<Protagonist>;
  pastConflicts: Array<ResolvedConflict>;
  /** Task 020: theme the engine detected (e.g. "lloguers": households displaced by rents). The AI must build the conflict around it. */
  focus?: string | null;
}

export interface DirectorResponse {
  conflict: Conflict | null;
  source: ResponseSource;
}

export interface ResolveRequest {
  conflict: Conflict;
  optionId: string | null;
  customMeasure: string | null;
  protagonists: Array<Protagonist>;
  context: CityContext;
}

export interface ResolveResponse {
  resolution: Resolution;
  source: ResponseSource;
}

export interface AssemblyTurnRequest {
  conflict: Conflict;
  protagonists: Array<Protagonist>;
  history: Array<AssemblyMessage>;
  proposal: string | null;
  round: 0 | 1 | 2;
  context: CityContext;
}

export interface AssemblyTurnResponse {
  messages: Array<AssemblyMessage>;
  proposals: Array<AssemblyProposal>;
  outcome: AssemblyOutcome | null;
  resolution: Resolution | null;
  source: ResponseSource;
}

export interface FeedPost {
  id: string;
  authorId: string | null;
  authorName: string;
  text: string;
}

export interface FeedRequest {
  context: CityContext;
  protagonists: Array<Protagonist>;
  trigger: string;
}

export interface FeedResponse {
  posts: Array<FeedPost>;
  headline: string | null;
  source: ResponseSource;
}

export interface HappinessHistoryEntry {
  day: number;
  happiness: HappinessSnapshot;
}

export interface ChronicleVoice {
  protagonistId: string;
  text: string;
}

export interface ChronicleRequest {
  context: CityContext;
  /** At least three protagonists to provide three distinct voices. */
  protagonists: Array<Protagonist>;
  decisions: Array<DecisionRecord>;
  happinessHistory: Array<HappinessHistoryEntry>;
}

export interface ChronicleResponse {
  title: string;
  voices: Array<ChronicleVoice>;
  closing: string;
  source: ResponseSource;
}

export interface WalkSample {
  cell: Cell;
  layers: LayerValues;
  visibility: number;
  incidents: Array<CivicIncident>;
}

export interface WalkRequest {
  protagonist: Protagonist;
  period: Franja;
  route: Array<WalkSample>;
}

export interface WalkPoint {
  cell: Cell;
  feeling: WalkFeeling;
  reason: string;
  proposalItemId: string | null;
}

export interface WalkResponse {
  protagonistId: string;
  summary: string;
  points: Array<WalkPoint>;
  source: ResponseSource;
}

export interface Milestone {
  id: MilestoneId;
  name: string;
  population: number;
  minimumBalance: number | null;
  unlocks: Array<string>;
  protagonistIds: Array<string>;
}

export interface BusLine {
  id: string;
  name: string;
  /** Stops in the order the player tapped them (road cells). */
  stops: Array<Cell>;
  /** Full road path through the network, looping back to the first stop. */
  path: Array<Cell>;
}

export interface GameState {
  version: 1;
  time: GameTime;
  money: number;
  roads: Array<Road>;
  busLines: Array<BusLine>;
  items: Array<PlacedItem>;
  zones: Array<Zone>;
  buildings: Array<Building>;
  activePolicies: Array<ActivePolicy>;
  protagonists: Array<Protagonist>;
  happiness: HappinessSnapshot;
  /** Accumulated AI/assembly/conflict effects per group, clamped to the AI limit (±15). Added to group satisfaction. */
  groupModifiers: ColectivoDeltas;
  /** Temporary income multipliers (e.g. assembly cost), removed when `untilDay`/`untilPeriod` is reached. */
  incomeModifiers: Array<{ id: string; ratio: number; untilDay: number; untilPeriod: Franja }>;
  activeConflicts: Array<Conflict>;
  resolvedConflicts: Array<ResolvedConflict>;
  incidents: Array<CivicIncident>;
  petitions: Array<Petition>;
  protests: Array<Protest>;
  decisions: Array<DecisionRecord>;
  randomSeed: number;
  milestone: MilestoneId;
  indicators: CityIndicators;
  happinessHistory: Array<HappinessHistoryEntry>;
  /** Task 020: tax rate per zone, in % (default 10). Missing on old saves. */
  taxes?: Record<ZoneType, number>;
  /** Task 015: tutorial missions: index of the current one, its progress and the ones done. */
  missions?: { index: number; progress: number; done: Array<string> };
  /** Task 019: festival preparations bought for the current or next festival (ids). */
  preparations?: Array<string>;
  /** Task 020: households that left because they could not pay the rent (newest last, trimmed to 20). */
  displacements?: Array<{ day: number; cell: Cell; households: number }>;
  /** Lleida events (src/lleida): fog, Lo Marraco, Aplec, newspaper and ending. Missing on old saves. */
  lleida?: LleidaState;
}

export interface LleidaState {
  /** Current fog: game seconds left, clicks on "Bufar la boira" and whether extra lamps were paid. */
  fog: { remaining: number; blows: number; lamps: boolean } | null;
  /** Game seconds since the last fog roll. */
  fogClock: number;
  /** First game day when Lo Marraco can be summoned again. */
  marracoDay: number;
  aplec: "pending" | "decision" | "done";
  /** Last game day with a new front page (−1 = none yet). */
  newspaperDay: number;
  ending: boolean;
  achievements: string[];
}

export interface BuildPreview {
  itemId: string;
  cells: Array<Cell>;
  valid: boolean;
  cost: number;
  radius: number;
}

export interface Heatmap {
  layer: MapLayerId | null;
  /** Task 014: values are a difference in −100…100 (positive = better): green/red, transparent near 0. */
  diverging?: boolean;
  perspective: Perspective | null;
  values: Array<number>;
  width: number;
  height: number;
}

/** Assembly is one multi-neighbor request per turn; streaming is transport-level. */
export type AssemblyRequest = AssemblyTurnRequest;
export type AssemblyResponse = AssemblyTurnResponse;

export type AgentKind = "pedestrian" | "car" | "bus" | "bike";

/** One visible moving agent; produced by `citizens`, drawn by `render`. */
export interface AgentSnapshot {
  id: string;
  kind: AgentKind;
  groupId: ColectivoId | null;
  position: GridPoint;
  /** Radians on the grid plane; 0 = +x. */
  heading: number;
}

export interface ProtagonistMarker {
  id: string;
  name: string;
  position: GridPoint;
}

export type RenderQuality = "high" | "low";

/** Task 014: small icon over a cell (▲▼ forecast on homes and neighbours, or a problem icon on unhappy homes). */
export interface MapMarker {
  id: string;
  cell: Cell;
  text: string;
  /** Task 030: "coin" = a shop that just charged (floating +€). */
  tone: "up" | "down" | "problem" | "coin";
  /** Tooltip / accessible label. */
  title?: string;
}

/** Implemented by render; callbacks report logical grid coordinates. */
export interface ViewAdapter {
  initialize(container: HTMLElement, map: MapData): void;
  paintRoads(roads: readonly Road[]): void;
  paintItems(items: readonly PlacedItem[]): void;
  paintBuildings(buildings: readonly Building[]): void;
  paintZones(zones: readonly Zone[]): void;
  setPeriod(period: Franja): void;
  /** Continuous lighting within the day, in [0, 1]. */
  setDayProgress(progress: number): void;
  setHeatmap(heatmap: Heatmap | null): void;
  showBuildPreview(preview: BuildPreview | null): void;
  setAgents(agents: readonly AgentSnapshot[]): void;
  setProtagonists(markers: readonly ProtagonistMarker[]): void;
  showSpeechBubble(protagonistId: string, text: string): void;
  showAlert(id: string, cell: Cell, text: string): void;
  clearAlert(id: string): void;
  setIncidents(incidents: readonly CivicIncident[]): void;
  /** Task 014: replaces every marker of this group ("forecast" or "problems"). */
  setMarkers(group: string, markers: readonly MapMarker[]): void;
  /** Task 016: service areas of the placed items of the chosen tool (centre in grid units, radius in cells). */
  showServiceRadii(circles: ReadonlyArray<{ center: GridPoint; radius: number }>): void;
  focusCell(cell: Cell): void;
  setQuality(quality: RenderQuality): void;
  onCellTap(callback: (cell: Cell) => void): () => void;
  /** Fires while dragging (preview) and on release (`done = true`); `end` is already snapped to a straight line. */
  onStraightDrag(callback: (start: Cell, end: Cell, done: boolean) => void): () => void;
  onProtagonistTap(callback: (protagonistId: string) => void): () => void;
  onAlertTap(callback: (id: string) => void): () => void;
  onIncidentTap(callback: (incidentId: string) => void): () => void;
  dispose(): void;
}

export interface BalanceConfig {
  economy: { initialMoney: number; residentTaxPerSecond: number; commercialTaxPerSecond: number; happinessMultiplierBase: number; happinessMultiplierDivisor: number; refundRatio: number; roadMaintenancePerCellPerSecond: number; busLineMaintenancePerSecond: number;
    /** Final balance: schools, cleaning, police… cost per resident above the starting village. */
    cityServicesPerResidentPerSecond: number; cityServicesFreeResidents: number };
  time: { daySeconds: number; periods: Franja[]; speeds: Speed[]; autoPause: string[]; weekendDays: number[] };
  ai: { minimumModifier: number; maximumModifier: number; timeoutRealSeconds: number; validationRetries: number; reactionsDebounceRealSeconds: number; feedIntervalRealSeconds: number };
  happiness: { protagonistWeight: number; homeWeight: number; routeWeight: number; smoothingGameSeconds: number; abandonBelow: number; abandonAfterDays: number };
  conflicts: { unresolvedPenaltyPerSeverityPerGameSecond: number; byMilestone: Record<MilestoneId, { maximumActive: number; intervalRealSeconds: number | null; scriptedTutorialOnly: boolean }> };
  assembly: { maximumNegotiationRounds: number; consensusMinimum: number; consensusMaximum: number; consensusGlobalBonus: number; majorityAcceptDelta: number; majorityRejectDelta: number; noAgreementDelta: number; incomeReductionRatio: number; incomeReductionPeriods: number };
  petitions: { happinessBelow: number; afterDays: number; addressedDelta: number; ignoredDelta: number };
  protests: { durationPeriods: number; blocksTraffic: boolean; blocksCommerce: boolean };
  chronicle: { intervalDays: number; decisionCount: number; voiceCount: number };
  render: { maximumVisibleAgents: number };
  /** Task 020: land value, rent, wages, wealth, taxes and levelling up. See docs/BALANCE.md. */
  land: LandBalance;
  /** Task 019: day 0 is this date (1 May, a Monday); preparations open this many days before a festival. */
  calendar: { startMonth: number; startDay: number; preparationDays: number; festivalConflictSeverity: number };
}

/** Task 020 balance. Land value is 0–100; rent and income are indices (1 ≈ a typical household). */
export interface LandBalance {
  base: number;
  /** Bonus at the source, fading linearly to 0 at `radius` cells. */
  sources: Record<"park" | "service" | "busStop" | "river" | "landmark", { bonus: number; radius: number }>;
  centre: { bonus: number; radius: number };
  /** Points subtracted per layer point: noise, traffic and dirt (50 − cleanliness, if positive). */
  penalties: { noise: number; traffic: number; dirt: number };
  /** Rent index = rentMin + landValue / 100 · rentSpan (× density factor). */
  rentMin: number;
  rentSpan: number;
  rentPerDensity: number;
  /** €/month shown on the building card for a rent index of 1. */
  rentEuros: number;
  /** Wage index by job type: shops, workshops (work density 1), offices (work density 2–3). */
  wages: { commercial: number; workshop: number; office: number };
  schoolWageBonus: number;
  schoolRadius: number;
  /** Household income index multiplier by wealth. */
  wealthIncome: Record<Wealth, number>;
  /** Residential tax multiplier by wealth. */
  wealthTax: Record<Wealth, number>;
  /** A household can pay when income ≥ rent · affordability. */
  affordability: number;
  /** Taxes in %: default, bounds, demand points lost per point above default (gained below). */
  taxes: { default: number; min: number; max: number; demandPerPoint: number; workTaxPerJobPerSecond: number;
    /** Share of a rate change that reaches income (people pay less, evade or move). */
    incomeElasticity: number;
    /** Satisfaction lost per point above the default by whoever pays it (residents; comerciants for commercial tax). */
    happinessPerPoint: number };
  /** Land value needed to reach density 2 and 3; a building drops one level below `value − downgradeMargin`. */
  levelUp: { density2: number; density3: number; downgradeMargin: number; serviceRadius: number };
  /** Households displaced per building that cannot pay, recent displacements that open the rent conflict, group delta per event. */
  displacement: { shareLeaving: number; conflictHouseholds: number; windowDays: number; groupDelta: number };
}

/** Task 019: a layer change applied around the festival's centre while it lasts. */
export interface FestivalLayerEffect { layer: LayerId; delta: number; periods: Franja[] }

export interface FestivalPreparation {
  id: string;
  name: string;
  description: string;
  cost: number;
  effects: { layers: FestivalLayerEffect[]; groupDeltas: ColectivoDeltas };
}

/** Task 019: a Lleida festival (config/events.json, data by Gemini G2). */
export interface FestivalEvent {
  id: string;
  name: string;
  description: string;
  month: number;
  day: number;
  durationDays: number;
  datesApproximate?: boolean;
  /** Where it happens; effects fade out at `radius` cells. */
  center: Cell;
  radius: number;
  effects: {
    layers: FestivalLayerEffect[];
    commerceIncomeMultiplier: number;
    visitorsMultiplier: number;
    groupDeltas: ColectivoDeltas;
  };
  conflictHints: string[];
  preparations: FestivalPreparation[];
}

/** Task 015: a short tutorial mission (config/missions.json, data by Gemini G6). */
export type MissionGoalKind = "buildRoad" | "paintZone" | "buildItem" | "reachPopulation" | "openLayer" | "resolveConflict"
  | "activatePolicy" | "setTaxes" | "createBusLine" | "talkToProtagonist" | "walk";
export interface Mission {
  id: string;
  title: string;
  text: string;
  hint: string;
  goal: { kind: MissionGoalKind; target?: string; count?: number };
  reward: number;
  unlockMilestone: MilestoneId;
}
