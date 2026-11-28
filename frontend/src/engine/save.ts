import { COLECTIVOS, type GameState } from '../core/contracts';

export interface SaveStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export const SAVE_KEY = 'ciutat-compartida:save';

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }

function validate(value: unknown): asserts value is GameState {
  if (!object(value) || value.version !== 1) throw new Error('Unsupported save version');
  const time = value.time;
  if (!object(time) || !finite(time.day) || !Number.isInteger(time.day) || time.day < 0
    || time.dayOfWeek !== time.day % 7 || !finite(time.dayProgress) || time.dayProgress < 0 || time.dayProgress >= 1
    || ![0, 1, 2, 4].includes(time.speed as number)
    || time.period !== ['mati', 'tarda', 'nit', 'matinada'][Math.floor(time.dayProgress * 4)]) throw new Error('Invalid saved time');
  if (!finite(value.money) || !finite(value.randomSeed)
    || !['poble', 'vila', 'ciutat_petita', 'ciutat', 'capital'].includes(value.milestone as string)) throw new Error('Invalid saved state');
  if (!object(value.groupModifiers) || !Object.values(value.groupModifiers).every(finite)) throw new Error('Invalid saved groupModifiers');
  for (const key of ['roads', 'busLines', 'incomeModifiers', 'items', 'zones', 'buildings', 'activePolicies', 'protagonists', 'activeConflicts',
    'resolvedConflicts', 'incidents', 'petitions', 'protests', 'decisions', 'happinessHistory']) {
    if (!Array.isArray(value[key]) || !value[key].every(object)) throw new Error(`Invalid saved ${key}`);
  }
  const happiness = value.happiness;
  if (!object(happiness) || !finite(happiness.general) || !object(happiness.byGroup)
    || !COLECTIVOS.every(id => finite(happiness.byGroup && (happiness.byGroup as Record<string, unknown>)[id]))
    || !object(happiness.byProtagonist) || !Object.values(happiness.byProtagonist).every(finite)) throw new Error('Invalid saved happiness');
  if (!object(value.indicators) || !['coexistence', 'perceivedSafety', 'noise', 'cleanliness', 'mobility', 'inclusion',
    'publicSpaceUse', 'activity', 'cost'].every(id => finite((value.indicators as Record<string, unknown>)[id]))) throw new Error('Invalid saved indicators');
}

export function serialize(state: GameState): string {
  validate(state);
  return JSON.stringify(state, (_key, value: unknown) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Non-finite saved number');
    return value;
  });
}

/** Fields added after the first saves; older saves get safe defaults before validation. */
function normalize(value: unknown): void {
  if (!object(value)) return;
  value.busLines ??= [];
  value.groupModifiers ??= {};
  value.incomeModifiers ??= [];
}

export function deserialize(json: string): GameState {
  const state: unknown = JSON.parse(json);
  normalize(state);
  validate(state);
  return state;
}

export function saveGame(storage: SaveStorage, state: GameState): void {
  storage.setItem(SAVE_KEY, serialize(state));
}

/** Missing, corrupt and unsupported saves return null. Storage I/O failures propagate to the caller. */
export function loadGame(storage: SaveStorage): GameState | null {
  const json = storage.getItem(SAVE_KEY);
  if (json === null) return null;
  try { return deserialize(json); } catch { return null; }
}
