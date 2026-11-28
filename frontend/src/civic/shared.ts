import type { Cell, DecisionRecord, GameState } from "../core/contracts";
import type { Engine } from "../engine";
import type { EventBus } from "../core/events";

export const cellKey = (cell: Cell): string => `${cell.x},${cell.y}`;
export const distance = (a: Cell, b: Cell): number =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (value: number, min = -15, max = 15): number =>
  Math.max(min, Math.min(max, Number.isFinite(value) ? value : 0));
export function uniqueId(state: GameState, prefix: string): string {
  const used = new Set([
    ...state.decisions.map((d) => d.id),
    ...state.incidents.map((d) => d.id),
    ...state.petitions.map((d) => d.id),
    ...state.protests.map((d) => d.id),
    ...state.protagonists.flatMap((p) => p.memory.map((m) => m.id)),
  ]);
  let index = state.decisions.length + 1;
  while (used.has(`${prefix}:${index}`)) index++;
  return `${prefix}:${index}`;
}
export function decision(
  state: GameState,
  kind: string,
  summary: string,
  impacts: DecisionRecord["impacts"] = [],
): DecisionRecord {
  const entry = {
    id: uniqueId(state, kind),
    day: state.time.day,
    kind,
    summary,
    impacts: structuredClone(impacts),
  };
  state.decisions.push(entry);
  return entry;
}
export function nextRandom(state: GameState): number {
  state.randomSeed = (Math.imul(state.randomSeed, 1664525) + 1013904223) >>> 0;
  return state.randomSeed / 4294967296;
}
export function gameSeconds(engine: Engine): number {
  return (
    (engine.state.time.day + engine.state.time.dayProgress) *
    engine.config.balance.time.daySeconds
  );
}
/** Uses actual clock movement, including speed and skips; never multiplies speed twice. */
export interface GameTimeSubscription {
  (): void;
  flush(): void;
}
export function onGameTime(
  engine: Engine,
  bus: EventBus,
  tick: (seconds: number) => void,
): GameTimeSubscription {
  let state = engine.state,
    last = gameSeconds(engine);
  const reset = (): void => {
    state = engine.state;
    last = gameSeconds(engine);
  };
  const offLoad = bus.on("gameLoaded", reset);
  const flush = (): void => {
    if (state !== engine.state) {
      reset();
      return;
    }
    const now = gameSeconds(engine),
      elapsed = Math.max(0, now - last);
    last = now;
    if (elapsed > 0) tick(elapsed);
  };
  const offTick = bus.on("timeTick", flush);
  const dispose = (() => {
    offLoad();
    offTick();
  }) as GameTimeSubscription;
  dispose.flush = flush;
  return dispose;
}
