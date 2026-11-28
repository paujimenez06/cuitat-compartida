import { EventBus } from '../core/events';
import type { Cell, CityIndicators, Franja, GameState, Impact, MapData, PolicyScope, Side, Speed } from '../core/contracts';
import { normalizeCity, removeBuilding, removeRoads } from './city';
import * as economy from './economy';
import { computeLayers, type LayerOptions } from './layers';
import * as persistence from './save';
import { createGame, defaultConfig, type EngineConfig } from './state';
import * as clock from './time';
import { applyHappiness, combineIndicators, computeHappiness, computeIndicators, computeLayerIndicators, recordHappinessDay, type LayerIndicators } from './happiness';
import { checkMilestone } from './milestones';
import { computeTargets, type SatisfactionTargets } from './satisfaction';
import { applyRents, assignWealth, computeLandValue, wealthGrid } from './land';
import { buyPreparation, expirePreparations, festivalStatus, secondsUntilDay } from './calendar';
import type { ZoneType } from '../core/contracts';

export { createGame, defaultConfig } from './state';
export type { EngineConfig } from './state';
export * from './economy';
export * from './layers';
export * from './save';
export * from './time';
export * from './population';
export * from './satisfaction';
export * from './happiness';
export * from './forecast';
export * from './perspective';
export * from './milestones';
export * from './city';
export * from './land';
export * from './calendar';

/** Task 036: safety net for the cached layer indicators (every real change already invalidates them). */
export const INDICATOR_REFRESH_GAME_SECONDS = 5;

export class Engine {
  state: GameState;
  targets: SatisfactionTargets;
  private readonly unsubscribe: Array<() => void>;

  constructor(readonly map: MapData, readonly config: EngineConfig = defaultConfig, readonly bus = new EventBus()) {
    this.state = createGame(map, config);
    normalizeCity(this.state, map, config.catalog, { emptyWithoutAccess: false, refundRatio: 0 });
    assignWealth(map, this.state, config);
    this.targets = computeTargets(map, this.state, this.state.time.period, config);
    applyHappiness(this.state, this.targets, 0, config, true);
    this.state.indicators = computeIndicators(map, this.state, config);
    recordHappinessDay(this.state);
    this.unsubscribe = [
      bus.on('skipToPeriod', period => this.skipToPeriod(period)),
      // Task 030 (D8, H13): a conflict does not stop the game; it warns and slows down to ×1.
      bus.on('conflictOpened', () => this.slowDown()),
      bus.on('conflictResolved', () => this.refreshHappiness()),
      bus.on('assemblyOpened', ({ conflictId }) => this.pause(`assembly:${conflictId}`)),
      bus.on('assemblyClosed', ({ conflictId }) => { this.resume(`assembly:${conflictId}`); this.refreshHappiness(); }),
      // Task 036: growth can change many buildings in one frame; recompute once, at the start of the next advance.
      bus.on('buildingsChanged', () => { this.version++; this.wealthDirty = true; this.targetsDirty = true; }),
      bus.on('reactionsReceived', () => { this.version++; this.targetsDirty = true; }),
    ];
  }

  /** Call after applying external simulation/AI state changes; no AI effects are invented here. */
  /** Population + balance between groups unlock the next milestone (GDD 12). */
  checkMilestone(): void {
    const reached = checkMilestone(this.state, this.config.protagonists);
    if (!reached) return;
    this.refreshHappiness(true);
    this.bus.emit('milestoneReached', { milestone: reached });
  }
  refreshHappiness(immediate = false): void {
    this.version++;
    this.flushPending(false);
    this.targets = computeTargets(this.map, this.state, this.state.time.period, this.config);
    this.stats.targetPasses++;
    applyHappiness(this.state, this.targets, 0, this.config, immediate);
    this.state.indicators = this.indicators();
    this.bus.emit('happinessUpdated', structuredClone(this.state.happiness));
  }

  // --- Task 036: compute layers and satisfaction only when the city changed (docs/RENDIMENT.md). ---
  /** Bumped by every change that can move layers, population or satisfaction. */
  private version = 0;
  private wealthDirty = false;
  private targetsDirty = false;
  private layerIndicators: { version: number; period: Franja; at: number; value: LayerIndicators } | null = null;
  /** How many times the expensive parts ran (for tests and the ?fps overlay). */
  readonly stats = { targetPasses: 0, layerIndicatorPasses: 0 };

  /** Apply the recalculations queued by `buildingsChanged` / `reactionsReceived` (once, however many events came). */
  private flushPending(refresh = true): void {
    if (this.wealthDirty) { this.wealthDirty = false; assignWealth(this.map, this.state, this.config); }
    if (this.targetsDirty) { this.targetsDirty = false; if (refresh) this.refreshHappiness(); }
  }

  /**
   * Indicators: the layer-based part is reused while the city, the period and the game minute are the same
   * (safety net: at least every INDICATOR_REFRESH_GAME_SECONDS of game time); the happiness/money part is fresh every time.
   */
  private indicators(options: economy.EconomyOptions = {}): CityIndicators {
    const now = (this.state.time.day + this.state.time.dayProgress) * this.config.balance.time.daySeconds;
    const cached = this.layerIndicators;
    if (!cached || cached.version !== this.version || cached.period !== this.state.time.period || now - cached.at >= INDICATOR_REFRESH_GAME_SECONDS || now < cached.at) {
      this.layerIndicators = { version: this.version, period: this.state.time.period, at: now,
        value: computeLayerIndicators(this.map, this.state, this.config) };
      this.stats.layerIndicatorPasses++;
    }
    return combineIndicators(this.layerIndicators!.value, this.state, this.config, { ...options, busLineCount: this.state.busLines.length });
  }

  private progress(gameSeconds: number, options: economy.EconomyOptions): clock.TimeAdvance {
    options = { ...options, busLineCount: this.state.busLines.length };
    const before = this.state.time.speed;
    return clock.advanceGameSeconds(this.state, gameSeconds, this.config.balance,
      seconds => {
        const target = computeHappiness(this.targets, this.config).general;
        const duration = this.config.balance.happiness.smoothingGameSeconds;
        // Integrate the exponential happiness curve exactly, so income is independent of frame size.
        const average = duration > 0 && seconds > 0 ? target + (this.state.happiness.general - target)
          * duration * -Math.expm1(-seconds / duration) / seconds : target;
        const averageState = { ...this.state, happiness: { ...this.state.happiness, general: average } };
        this.state.money += economy.getEconomy(averageState, this.config, options).net * seconds;
        applyHappiness(this.state, this.targets, seconds, this.config);
      },
      change => {
        if (change.current === this.config.balance.time.periods[0]) { this.checkRents(); expirePreparations(this.state, this.config); }
        this.refreshHappiness();
        recordHappinessDay(this.state);
        this.bus.emit('periodChanged', { previous: change.previous, current: change.current });
        // A speed change raised by a listener takes effect at that exact boundary.
        return before === this.state.time.speed;
      });
  }

  advance(realSeconds: number, options: economy.EconomyOptions = {}): clock.TimeAdvance {
    if (!Number.isFinite(realSeconds) || realSeconds < 0) throw new RangeError('Invalid elapsed time');
    this.flushPending();
    const result = this.progress(realSeconds * this.state.time.speed, options);
    this.checkMilestone();
    this.state.indicators = this.indicators(options);
    this.bus.emit('happinessUpdated', structuredClone(this.state.happiness));
    this.bus.emit('timeTick', { ...this.state.time });
    return result;
  }

  skipToPeriod(period: Franja, options: economy.EconomyOptions = {}): clock.TimeAdvance {
    const result = this.progress(clock.secondsUntilPeriod(this.state, period, this.config.balance), options);
    this.state.indicators = this.indicators(options);
    this.bus.emit('happinessUpdated', structuredClone(this.state.happiness));
    this.bus.emit('timeTick', { ...this.state.time });
    return result;
  }

  setSpeed(speed: Speed): void { this.changeSpeed(() => clock.setSpeed(this.state, speed)); }
  pause(reason: string): void { this.changeSpeed(() => clock.pause(this.state, reason)); }
  resume(reason: string): void { this.changeSpeed(() => clock.resume(this.state, reason)); }
  /** Task 030: at most ×1, never a pause (used when a conflict opens). */
  slowDown(): void { this.changeSpeed(() => clock.slowDown(this.state, 1)); }
  private changeSpeed(action: () => void): void {
    const before = this.state.time.speed;
    action();
    if (before !== this.state.time.speed) this.bus.emit('speedChanged', this.state.time.speed);
  }

  /** Task 020: once a day, households that cannot pay the rent leave (statistically) and the groups that suffer it most lose satisfaction. */
  checkRents(): void {
    const moved = applyRents(this.map, this.state, this.config);
    if (!moved.length) return;
    const rules = this.config.balance.land.displacement;
    const households = moved.reduce((sum, entry) => sum + entry.households, 0);
    const cell = { ...moved[0].building.cell };
    const log = this.state.displacements ?? (this.state.displacements = []);
    log.push({ day: this.state.time.day, cell, households });
    log.splice(0, Math.max(0, log.length - 20));
    const limit = this.config.balance.ai.maximumModifier;
    for (const id of ['joves', 'estudiants', 'nouvinguts'] as const)
      this.state.groupModifiers[id] = Math.max(-limit, Math.min(limit, (this.state.groupModifiers[id] ?? 0) + rules.groupDelta));
    this.bus.emit('buildingsChanged', { buildings: this.state.buildings });
    this.bus.emit('householdsDisplaced', { day: this.state.time.day, cell, households });
  }
  /** Task 019: buy a preparation for the coming festival (charged now, applied while it lasts). */
  buyPreparation(id: string) {
    const preparation = buyPreparation(this.state, id, this.config);
    if (preparation) this.refreshHappiness();
    return preparation;
  }
  /** Task 019: advance (with all the game rules) until the morning the next festival starts. */
  skipToFestival(options: economy.EconomyOptions = {}): clock.TimeAdvance | null {
    const { next, active } = festivalStatus(this.state, this.config);
    if (!next || active) return null;
    const result = this.progress(secondsUntilDay(this.state, this.state.time.day + festivalStatus(this.state, this.config).daysUntil, this.config) + 0.01, options);
    this.state.indicators = this.indicators(options);
    this.bus.emit('happinessUpdated', structuredClone(this.state.happiness));
    this.bus.emit('timeTick', { ...this.state.time });
    return result;
  }
  setTaxes(taxes: Partial<Record<ZoneType, number>>): Record<ZoneType, number> {
    const result = economy.setTaxes(this.state, taxes, this.config);
    this.bus.emit('taxesChanged', { ...result });
    return result;
  }
  landValue() { return computeLandValue(this.map, this.state, this.config); }
  wealthGrid() { return wealthGrid(this.map, this.state); }
  getEconomy(options: economy.EconomyOptions = {}): economy.EconomyBreakdown {
    return economy.getEconomy(this.state, this.config, { ...options, busLineCount: this.state.busLines.length });
  }
  computeLayers(period: Franja = this.state.time.period, options: LayerOptions = {}) {
    return computeLayers(this.map, this.state, period, this.config, options);
  }
  buyRoad(itemId: string, cells: readonly Cell[], bridgeCells: readonly Cell[] = []) {
    const roads = economy.buyRoad(this.state, itemId, cells, this.config, bridgeCells);
    if (roads) { this.refreshHappiness(); this.bus.emit('roadDrawn', { roads }); }
    return roads;
  }
  addBikeLane(cells: readonly Cell[]) {
    const item = this.config.catalog.find(item => item.id === 'bike_lane');
    const wanted = new Set(cells.map(cell => `${cell.x},${cell.y}`));
    if (!item || !wanted.size || !Number.isFinite(item.cost) || item.cost < 0) return null;
    const roads = this.state.roads.filter(road => wanted.has(`${road.cell.x},${road.cell.y}`));
    if (roads.length !== wanted.size || roads.some(road => road.type === 'vianants')) return null;
    const fresh = roads.filter(road => !road.bikeLane);
    const cost = fresh.length * item.cost;
    if (!fresh.length || this.state.money < cost) return null;
    this.state.money -= cost;
    for (const road of fresh) road.bikeLane = true;
    let sequence = this.state.decisions.length + 1;
    while (this.state.decisions.some(decision => decision.id === `bike-lane-${sequence}`)) sequence++;
    this.state.decisions.push({ id: `bike-lane-${sequence}`, day: this.state.time.day, kind: 'buyBikeLane',
      summary: `Carril bici en ${fresh.length} caselles`, impacts: [] });
    this.refreshHappiness();
    this.bus.emit('roadDrawn', { roads: fresh });
    return fresh;
  }
  annotateLastDecision(impacts: readonly Impact[]): boolean {
    const decision = this.state.decisions.at(-1);
    if (!decision) return false;
    decision.impacts = structuredClone([...impacts]);
    return true;
  }
  buyItem(itemId: string, cell: Cell, side?: Side) {
    const item = economy.buyItem(this.state, itemId, cell, this.config, side);
    if (item) { this.refreshHappiness(); this.bus.emit('constructionCompleted', item); }
    return item;
  }
  removeItem(uid: string): boolean {
    const removed = economy.removeItem(this.state, uid, this.config);
    if (removed) { this.refreshHappiness(); this.bus.emit('constructionRemoved', { uid }); }
    return removed;
  }
  /** Demolish road cells (task 012): 50 % back, furniture retired, buildings without access emptied. */
  demolishRoads(cells: readonly Cell[]) {
    const plan = removeRoads(this.state, this.map, this.config.catalog, cells, this.config.balance.economy.refundRatio);
    if (!plan) return null;
    this.bus.emit('roadRemoved', { cells: plan.cells });
    for (const item of plan.items) this.bus.emit('constructionRemoved', { uid: item.uid });
    this.bus.emit('buildingsChanged', { buildings: this.state.buildings });
    return plan;
  }
  /** Demolish one building; its zone stays painted and empty. */
  demolishBuilding(uid: string): boolean {
    if (!removeBuilding(this.state, uid)) return false;
    this.bus.emit('buildingRemoved', { uid });
    this.bus.emit('buildingsChanged', { buildings: this.state.buildings });
    return true;
  }
  activatePolicy(id: string, scope: PolicyScope = { kind: 'city' }) {
    const active = economy.activatePolicy(this.state, id, scope, this.config);
    if (active) { this.refreshHappiness(); this.bus.emit('policyActivated', active); }
    return active;
  }
  deactivatePolicy(id: string): boolean {
    const removed = economy.deactivatePolicy(this.state, id, this.config);
    if (removed) { this.refreshHappiness(); this.bus.emit('policyDeactivated', { id }); }
    return removed;
  }
  saveGame(storage: persistence.SaveStorage): void {
    persistence.saveGame(storage, this.state);
    this.bus.emit('gameSaved', { version: 1 });
  }
  loadGame(storage: persistence.SaveStorage): boolean {
    const state = persistence.loadGame(storage);
    if (!state) return false;
    this.state = state;
    normalizeCity(this.state, this.map, this.config.catalog, { refundRatio: this.config.balance.economy.refundRatio });
    assignWealth(this.map, this.state, this.config);
    this.refreshHappiness();
    this.bus.emit('gameLoaded', state);
    return true;
  }
  dispose(): void { for (const off of this.unsubscribe) off(); }
}
export * from './scope';
