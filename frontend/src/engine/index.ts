import { EventBus } from '../core/events';
import type { Cell, Franja, GameState, MapData, PolicyScope, Speed } from '../core/contracts';
import * as economy from './economy';
import { computeLayers, type LayerOptions } from './layers';
import * as persistence from './save';
import { createGame, defaultConfig, type EngineConfig } from './state';
import * as clock from './time';

export { createGame, defaultConfig } from './state';
export type { EngineConfig } from './state';
export * from './economy';
export * from './layers';
export * from './save';
export * from './time';

export class Engine {
  state: GameState;
  private readonly unsubscribe: Array<() => void>;

  constructor(readonly map: MapData, readonly config: EngineConfig = defaultConfig, readonly bus = new EventBus()) {
    this.state = createGame(map, config);
    this.unsubscribe = [
      bus.on('skipToPeriod', period => this.skipToPeriod(period)),
      bus.on('conflictOpened', conflict => this.pause(`conflict:${conflict.id}`)),
      bus.on('conflictResolved', ({ conflictId }) => this.resume(`conflict:${conflictId}`)),
      bus.on('assemblyOpened', ({ conflictId }) => this.pause(`assembly:${conflictId}`)),
      bus.on('assemblyClosed', ({ conflictId }) => this.resume(`assembly:${conflictId}`)),
    ];
  }

  private progress(gameSeconds: number, options: economy.EconomyOptions): clock.TimeAdvance {
    const before = this.state.time.speed;
    return clock.advanceGameSeconds(this.state, gameSeconds, this.config.balance,
      seconds => { this.state.money += this.getEconomy(options).net * seconds; },
      change => {
        this.bus.emit('periodChanged', { previous: change.previous, current: change.current });
        // A speed change raised by a listener takes effect at that exact boundary.
        return before === this.state.time.speed;
      });
  }

  advance(realSeconds: number, options: economy.EconomyOptions = {}): clock.TimeAdvance {
    if (!Number.isFinite(realSeconds) || realSeconds < 0) throw new RangeError('Invalid elapsed time');
    const result = this.progress(realSeconds * this.state.time.speed, options);
    this.bus.emit('timeTick', { ...this.state.time });
    return result;
  }

  skipToPeriod(period: Franja, options: economy.EconomyOptions = {}): clock.TimeAdvance {
    const result = this.progress(clock.secondsUntilPeriod(this.state, period, this.config.balance), options);
    this.bus.emit('timeTick', { ...this.state.time });
    return result;
  }

  setSpeed(speed: Speed): void { this.changeSpeed(() => clock.setSpeed(this.state, speed)); }
  pause(reason: string): void { this.changeSpeed(() => clock.pause(this.state, reason)); }
  resume(reason: string): void { this.changeSpeed(() => clock.resume(this.state, reason)); }
  private changeSpeed(action: () => void): void {
    const before = this.state.time.speed;
    action();
    if (before !== this.state.time.speed) this.bus.emit('speedChanged', this.state.time.speed);
  }

  getEconomy(options: economy.EconomyOptions = {}): economy.EconomyBreakdown {
    return economy.getEconomy(this.state, this.config, options);
  }
  computeLayers(period: Franja = this.state.time.period, options: LayerOptions = {}) {
    return computeLayers(this.map, this.state, period, this.config, options);
  }
  buyRoad(itemId: string, cells: readonly Cell[]) {
    const roads = economy.buyRoad(this.state, itemId, cells, this.config);
    if (roads) this.bus.emit('roadDrawn', { roads });
    return roads;
  }
  buyItem(itemId: string, cell: Cell) {
    const item = economy.buyItem(this.state, itemId, cell, this.config);
    if (item) this.bus.emit('constructionCompleted', item);
    return item;
  }
  removeItem(uid: string): boolean {
    const removed = economy.removeItem(this.state, uid, this.config);
    if (removed) this.bus.emit('constructionRemoved', { uid });
    return removed;
  }
  activatePolicy(id: string, scope: PolicyScope = { kind: 'city' }) {
    const active = economy.activatePolicy(this.state, id, scope, this.config);
    if (active) this.bus.emit('policyActivated', active);
    return active;
  }
  deactivatePolicy(id: string): boolean {
    const removed = economy.deactivatePolicy(this.state, id, this.config);
    if (removed) this.bus.emit('policyDeactivated', { id });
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
    this.bus.emit('gameLoaded', state);
    return true;
  }
  dispose(): void { for (const off of this.unsubscribe) off(); }
}
