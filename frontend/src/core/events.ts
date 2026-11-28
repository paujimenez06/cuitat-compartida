import type { ActivePolicy, AiProvenance, ResponseSource, AssemblyOutcome, Building, Cell, CivicIncident, Conflict, FeedPost, Franja, MilestoneId,
  GameState, GameTime, HappinessSnapshot, IncidentResponse, MapLayerId, Perspective, ZoneType,
  PlacedItem, Reaction, Resolution, Road, Speed, Zone } from './contracts';

export interface GameEvents {
  periodChanged: { previous: Franja; current: Franja };
  timeTick: GameTime;
  speedChanged: Speed;
  skipToPeriod: Franja;
  toolSelected: { itemId: string | null };
  constructionRequested: { itemId: string; cell: Cell };
  constructionCompleted: PlacedItem;
  constructionRemoved: { uid: string };
  roadDrawn: { roads: Road[] };
  /** Roads demolished; buildings left without a road are emptied by the simulation. */
  roadRemoved: { cells: Cell[] };
  buildingRemoved: { uid: string };
  zonePainted: { zones: Zone[] };
  buildingsChanged: { buildings: Building[] };
  layerSelected: MapLayerId | null;
  /** Task 020. */
  taxesChanged: Record<ZoneType, number>;
  householdsDisplaced: { day: number; cell: Cell; households: number };
  /** Task 015. */
  protagonistOpened: { protagonistId: string };
  busLineCreated: { lineId: string };
  walkCompleted: { protagonistId: string };
  missionCompleted: { missionId: string; reward: number };
  perspectiveSelected: Perspective | null;
  happinessUpdated: HappinessSnapshot;
  /** Task 031: `provenance` says whether the AI or the local text wrote them, and what it looked at. */
  reactionsReceived: { reactions: Reaction[]; provenance?: AiProvenance };
  /** Task 031: emitted just before `conflictOpened` (frontend only, the Conflict itself is unchanged). */
  conflictProvenance: { conflictId: string; provenance: AiProvenance };
  conflictOpened: Conflict;
  conflictResolved: { conflictId: string; resolution: Resolution };
  assemblyOpened: { conflictId: string };
  assemblyClosed: { conflictId: string; outcome: AssemblyOutcome };
  incidentOpened: CivicIncident;
  incidentResolved: { incidentId: string; response: IncidentResponse };
  policyActivated: ActivePolicy;
  policyDeactivated: { id: string };
  chronicleOpened: { day: number };
  milestoneReached: { milestone: MilestoneId };
  feedPosted: { posts: FeedPost[]; headline: string | null; source?: ResponseSource; provenance?: AiProvenance };
  petitionOpened: { petitionId: string };
  protestStarted: { protestId: string };
  gameSaved: { version: 1 };
  gameLoaded: GameState;
}

export class EventBus<Events extends object = GameEvents> {
  private readonly listeners: { [K in keyof Events]?: Set<(payload: Events[K]) => void> } = {};

  on<K extends keyof Events>(event: K, listener: (payload: Events[K]) => void): () => void {
    (this.listeners[event] ??= new Set()).add(listener);
    return () => this.off(event, listener);
  }

  off<K extends keyof Events>(event: K, listener: (payload: Events[K]) => void): void {
    this.listeners[event]?.delete(listener);
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    // Snapshot subscriptions so a listener can safely subscribe/unsubscribe during dispatch.
    for (const listener of [...(this.listeners[event] ?? [])]) listener(payload);
  }
}
