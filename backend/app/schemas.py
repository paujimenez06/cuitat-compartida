"""Wire models mirrored from frontend/src/core/contracts.ts. No AI calls."""
from __future__ import annotations
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field

Score = Annotated[float, Field(ge=0, le=100)]
Unit = Annotated[float, Field(ge=0, le=1)]
Weekday = Annotated[int, Field(ge=0, le=6)]
Severity = Annotated[int, Field(ge=1, le=3)]
AiDelta = Annotated[float, Field(ge=-15, le=15)]

# Optional fields added after the first contracts: omitted from the JSON when missing (like `?:` in TypeScript).
Optional = Field(default=None, exclude_if=lambda value: value is None)

class WireModel(BaseModel):
    model_config = ConfigDict(extra="forbid")

Franja = Literal['mati', 'tarda', 'nit', 'matinada']
Speed = Literal[0, 1, 2, 4]
ColectivoId = Literal['joves', 'gent_gran', 'families', 'comerciants', 'dones_nit', 'mobilitat_reduida', 'nouvinguts', 'estudiants']
LayerId = Literal['noise', 'light', 'activity', 'cleanliness', 'accessibility', 'traffic']
Side = Literal['n', 's', 'e', 'w']
Wealth = Literal['baixa', 'mitjana', 'alta']
Placement = Literal['land', 'sidewalk', 'junction']
NeedId = Literal['quiet', 'safety', 'activity', 'accessibility', 'cleanliness', 'mobility']
TileType = Literal['grass', 'water', 'road', 'bridge', 'hill', 'park', 'building', 'zone']
RoadType = Literal['carrer', 'avinguda', 'vianants']
CatalogCategory = Literal['roads', 'zones', 'services', 'furniture', 'transport', 'policies', 'monuments']
ZoneType = Literal['residential', 'commercial', 'work']
MilestoneId = Literal['poble', 'vila', 'ciutat_petita', 'ciutat', 'capital']
IndicatorId = Literal['coexistence', 'perceivedSafety', 'noise', 'cleanliness', 'mobility', 'inclusion', 'publicSpaceUse', 'activity', 'cost']
IncidentResponse = Literal['sanction', 'educate', 'infrastructure', 'ignore']
IncidentType = Literal['litter', 'dog_fouling', 'graffiti', 'parked_scooters', 'night_shouting']
AssemblyStance = Literal['accepta', 'negocia', 'rebutja']
AssemblyOutcome = Literal['consens', 'majoria', 'sense_acord']
ResponseSource = Literal['ai', 'fallback', 'demo']
Emotion = Literal['happy', 'angry', 'worried', 'hopeful', 'neutral']
OptionAction = Literal['measure', 'assembly', 'ignore']
WalkFeeling = Literal['safe', 'unsafe', 'comfortable']
DensityLevel = Literal[1, 2, 3]

class NeedWeights(WireModel):
    quiet: Unit
    safety: Unit
    activity: Unit
    accessibility: Unit
    cleanliness: Unit
    mobility: Unit

class ColectivoScores(WireModel):
    joves: Score
    gent_gran: Score
    families: Score
    comerciants: Score
    dones_nit: Score
    mobilitat_reduida: Score
    nouvinguts: Score
    estudiants: Score

class CityIndicators(WireModel):
    coexistence: Score
    perceivedSafety: Score
    noise: Score
    cleanliness: Score
    mobility: Score
    inclusion: Score
    publicSpaceUse: Score
    activity: Score
    cost: Score

class LayerValues(WireModel):
    noise: Score
    light: Score
    activity: Score
    cleanliness: Score
    accessibility: Score
    traffic: Score
ColectivoDeltas = dict[ColectivoId, AiDelta]
IndicatorDeltas = dict[IndicatorId, float]

class ProtagonistTarget(WireModel):
    kind: Literal["protagonist"]
    id: str
class ColectivoTarget(WireModel):
    kind: Literal["colectivo"]
    id: ColectivoId
ImpactTarget = Annotated[ProtagonistTarget | ColectivoTarget, Field(discriminator="kind")]
Perspective = ImpactTarget
class CityScope(WireModel):
    kind: Literal["city"]
class CellsScope(WireModel):
    kind: Literal["cells"]
    cells: list[Cell]
PolicyScope = Annotated[CityScope | CellsScope, Field(discriminator="kind")]

class Cell(WireModel):
    x: int
    y: int

class Size(WireModel):
    width: int
    height: int

class Road(WireModel):
    cell: Cell
    type: RoadType
    bikeLane: bool

class Zone(WireModel):
    cell: Cell
    type: ZoneType

class Building(WireModel):
    uid: str
    cell: Cell
    zone: ZoneType
    density: DensityLevel
    facing: Side | None = Optional
    variant: int | None = Optional
    wealth: Wealth | None = Optional
    residents: int
    jobs: int
    occupancy: Unit
    satisfaction: Score

class Landmark(WireModel):
    id: str
    name: str
    cell: Cell
    size: Size

class MapCamera(WireModel):
    target: tuple[float, float]
    zoom: float

class MapData(WireModel):
    width: int
    height: int
    tiles: list[TileType]
    initialRoads: list[Road]
    initialBuildings: list[Building]
    landmarks: list[Landmark]
    camera: MapCamera | None = Optional

class CatalogLayerEffect(WireModel):
    layer: LayerId
    delta: float
    radius: float
    periods: list[Franja]

class CatalogItem(WireModel):
    id: str
    name: str
    category: CatalogCategory
    cost: float
    maintenancePerSecond: float
    incomePerSecond: float
    unlockMilestone: MilestoneId
    size: Size
    radius: float
    effects: list[CatalogLayerEffect]
    requiresRoad: bool
    roadType: RoadType | None
    bikeLane: bool
    zoneType: ZoneType | None
    incomeDuringEventsOnly: bool
    placement: Placement | None = Optional
    landmark: bool | None = Optional
    description: str | None = Optional

class PlacedItem(WireModel):
    uid: str
    itemId: str
    cell: Cell
    side: Side | None = Optional

class GameTime(WireModel):
    day: int
    dayOfWeek: Weekday
    dayProgress: Unit
    period: Franja
    speed: Speed

class ColectivoProfile(WireModel):
    id: ColectivoId
    name: str
    weights: NeedWeights

class RoutineEntry(WireModel):
    period: Franja
    destination: str
    cell: Cell | None

class MemoryEntry(WireModel):
    id: str
    day: int
    text: str
    modifier: AiDelta
    causeId: str | None

class Protagonist(WireModel):
    id: str
    name: str
    age: int
    groupIds: list[ColectivoId]
    home: Cell
    work: Cell | None
    routine: list[RoutineEntry]
    needs: NeedWeights
    personality: str
    relationships: dict[str, str]
    memory: list[MemoryEntry]
    satisfaction: Score
    aiModifier: AiDelta
    unlockMilestone: MilestoneId

class HappinessSnapshot(WireModel):
    general: Score
    byGroup: ColectivoScores
    byProtagonist: dict[str, Score]

class Impact(WireModel):
    target: ImpactTarget
    delta: AiDelta
    memory: str | None

class LayerEffect(WireModel):
    layer: LayerId
    center: Cell
    radius: float
    delta: float
    periods: list[Franja]

class PolicyEffects(WireModel):
    layers: list[CatalogLayerEffect]
    groupDeltas: ColectivoDeltas
    indicatorDeltas: IndicatorDeltas
    incidentMultiplier: float
    delayDays: float

class PolicyEconomy(WireModel):
    rentMultiplier: float | None = Optional
    lowIncomeSupport: float | None = Optional

class Policy(WireModel):
    id: str
    name: str
    costPerMinute: float
    incomePerMinute: float
    unlockMilestone: MilestoneId
    effects: PolicyEffects
    weekdays: list[Weekday]
    periods: list[Franja]
    economy: PolicyEconomy | None = Optional

class ActivePolicy(WireModel):
    id: str
    scope: PolicyScope

class ConflictOption(WireModel):
    id: str
    text: str
    cost: float
    action: OptionAction
    policyId: str | None = Optional
    preparationId: str | None = Optional

class Conflict(WireModel):
    id: str
    title: str
    description: str
    cell: Cell
    protagonistIds: list[str]
    groupIds: list[ColectivoId]
    severity: Severity
    options: Annotated[list[ConflictOption], Field(min_length=4, max_length=4)]

class Resolution(WireModel):
    summary: str
    impacts: list[Impact]
    layerEffects: list[LayerEffect]
    headline: str | None
    resolved: bool

class ResolvedConflict(WireModel):
    conflict: Conflict
    resolution: Resolution
    day: int

class CivicIncident(WireModel):
    id: str
    type: IncidentType
    cell: Cell
    description: str
    responses: list[IncidentResponse]

class Petition(WireModel):
    id: str
    colectivo: ColectivoId
    text: str
    signatures: int
    createdDay: int
    addressed: bool

class Protest(WireModel):
    id: str
    petitionId: str
    colectivo: ColectivoId
    cells: list[Cell]
    remainingGameSeconds: float

class AssemblyMessage(WireModel):
    protagonistId: str
    text: str
    stance: AssemblyStance | None

class AssemblyProposal(WireModel):
    id: str
    text: str

class DecisionRecord(WireModel):
    id: str
    day: int
    kind: str
    summary: str
    impacts: list[Impact]

class LayerSample(WireModel):
    cell: Cell
    values: LayerValues

class CityContext(WireModel):
    time: GameTime
    milestone: MilestoneId
    population: int
    money: float
    indicators: CityIndicators
    happiness: HappinessSnapshot
    layerSamples: list[LayerSample]
    recentDecisions: list[DecisionRecord]
    activeConflicts: list[Conflict]

class LayerChange(WireModel):
    cell: Cell
    before: LayerValues
    after: LayerValues

class Reaction(WireModel):
    protagonistId: str
    phrase: str
    emotion: Emotion
    memoryModifier: AiDelta
    memory: str | None

class ReactionsRequest(WireModel):
    protagonists: list[Protagonist]
    change: str
    layerChanges: list[LayerChange]
    time: GameTime

class ReactionsResponse(WireModel):
    reactions: list[Reaction]
    source: ResponseSource

class DirectorRequest(WireModel):
    context: CityContext
    protagonists: list[Protagonist]
    pastConflicts: list[ResolvedConflict]
    focus: str | None = Optional

class DirectorResponse(WireModel):
    conflict: Conflict | None
    source: ResponseSource

class ResolveRequest(WireModel):
    conflict: Conflict
    optionId: str | None
    customMeasure: str | None
    protagonists: list[Protagonist]
    context: CityContext

class ResolveResponse(WireModel):
    resolution: Resolution
    source: ResponseSource

class AssemblyTurnRequest(WireModel):
    conflict: Conflict
    protagonists: list[Protagonist]
    history: list[AssemblyMessage]
    proposal: str | None
    round: Literal[0, 1, 2]
    context: CityContext

class AssemblyTurnResponse(WireModel):
    messages: list[AssemblyMessage]
    proposals: list[AssemblyProposal]
    outcome: AssemblyOutcome | None
    resolution: Resolution | None
    source: ResponseSource

class FeedPost(WireModel):
    id: str
    authorId: str | None
    authorName: str
    text: str

class FeedRequest(WireModel):
    context: CityContext
    protagonists: list[Protagonist]
    trigger: str

class FeedResponse(WireModel):
    posts: list[FeedPost]
    headline: str | None
    source: ResponseSource

class HappinessHistoryEntry(WireModel):
    day: int
    happiness: HappinessSnapshot

class ChronicleVoice(WireModel):
    protagonistId: str
    text: str

class ChronicleRequest(WireModel):
    context: CityContext
    protagonists: Annotated[list[Protagonist], Field(min_length=3)]
    decisions: list[DecisionRecord]
    happinessHistory: list[HappinessHistoryEntry]

class ChronicleResponse(WireModel):
    title: str
    voices: Annotated[list[ChronicleVoice], Field(min_length=3, max_length=3)]
    closing: str
    source: ResponseSource

class WalkSample(WireModel):
    cell: Cell
    layers: LayerValues
    visibility: Score
    incidents: list[CivicIncident]

class WalkRequest(WireModel):
    protagonist: Protagonist
    period: Franja
    route: list[WalkSample]

class WalkPoint(WireModel):
    cell: Cell
    feeling: WalkFeeling
    reason: str
    proposalItemId: str | None

class WalkResponse(WireModel):
    protagonistId: str
    summary: str
    points: list[WalkPoint]
    source: ResponseSource

class Milestone(WireModel):
    id: MilestoneId
    name: str
    population: int
    minimumBalance: Score | None
    unlocks: list[str]
    protagonistIds: list[str]

class Displacement(WireModel):
    day: int
    cell: Cell
    households: int

class LleidaFog(WireModel):
    remaining: float
    blows: int
    lamps: bool

class LleidaState(WireModel):
    fog: LleidaFog | None
    fogClock: float
    marracoDay: float
    aplec: Literal['pending', 'decision', 'done']
    newspaperDay: float
    ending: bool
    achievements: list[str]

class GameState(WireModel):
    version: Literal[1]
    time: GameTime
    money: float
    roads: list[Road]
    items: list[PlacedItem]
    zones: list[Zone]
    buildings: list[Building]
    activePolicies: list[ActivePolicy]
    protagonists: list[Protagonist]
    happiness: HappinessSnapshot
    activeConflicts: list[Conflict]
    resolvedConflicts: list[ResolvedConflict]
    incidents: list[CivicIncident]
    petitions: list[Petition]
    protests: list[Protest]
    decisions: list[DecisionRecord]
    randomSeed: int
    milestone: MilestoneId
    indicators: CityIndicators
    happinessHistory: list[HappinessHistoryEntry]
    taxes: dict[ZoneType, float] | None = Optional
    displacements: list[Displacement] | None = Optional
    lleida: LleidaState | None = Optional

class BuildPreview(WireModel):
    itemId: str
    cells: list[Cell]
    valid: bool
    cost: float
    radius: float

class Heatmap(WireModel):
    layer: LayerId | None
    perspective: Perspective | None
    values: list[float]
    width: int
    height: int

AssemblyRequest = AssemblyTurnRequest
AssemblyResponse = AssemblyTurnResponse

# Resolve forward references after all wire models have been declared.
Cell.model_rebuild()
Size.model_rebuild()
Road.model_rebuild()
Zone.model_rebuild()
Building.model_rebuild()
Landmark.model_rebuild()
MapData.model_rebuild()
CatalogLayerEffect.model_rebuild()
CatalogItem.model_rebuild()
PlacedItem.model_rebuild()
GameTime.model_rebuild()
ColectivoProfile.model_rebuild()
RoutineEntry.model_rebuild()
MemoryEntry.model_rebuild()
Protagonist.model_rebuild()
HappinessSnapshot.model_rebuild()
Impact.model_rebuild()
LayerEffect.model_rebuild()
PolicyEffects.model_rebuild()
Policy.model_rebuild()
ActivePolicy.model_rebuild()
ConflictOption.model_rebuild()
Conflict.model_rebuild()
Resolution.model_rebuild()
ResolvedConflict.model_rebuild()
CivicIncident.model_rebuild()
Petition.model_rebuild()
Protest.model_rebuild()
AssemblyMessage.model_rebuild()
AssemblyProposal.model_rebuild()
DecisionRecord.model_rebuild()
LayerSample.model_rebuild()
CityContext.model_rebuild()
LayerChange.model_rebuild()
Reaction.model_rebuild()
ReactionsRequest.model_rebuild()
ReactionsResponse.model_rebuild()
DirectorRequest.model_rebuild()
DirectorResponse.model_rebuild()
ResolveRequest.model_rebuild()
ResolveResponse.model_rebuild()
AssemblyTurnRequest.model_rebuild()
AssemblyTurnResponse.model_rebuild()
FeedPost.model_rebuild()
FeedRequest.model_rebuild()
FeedResponse.model_rebuild()
HappinessHistoryEntry.model_rebuild()
ChronicleVoice.model_rebuild()
ChronicleRequest.model_rebuild()
ChronicleResponse.model_rebuild()
WalkSample.model_rebuild()
WalkRequest.model_rebuild()
WalkPoint.model_rebuild()
WalkResponse.model_rebuild()
Milestone.model_rebuild()
GameState.model_rebuild()
BuildPreview.model_rebuild()
Heatmap.model_rebuild()
CellsScope.model_rebuild()
