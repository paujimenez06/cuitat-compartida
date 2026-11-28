import { describe, expect, it } from 'vitest';
import type { MapData } from '../core/contracts';
import { events } from '../config';
import { Engine, getEconomy } from './index';
import { buyPreparation, dateOf, festivalStartDay, festivalStatus, formatDate, visitorsMultiplier } from './calendar';
import { defaultConfig as config } from './state';

function map(): MapData {
  const width = 40, height = 40;
  const tiles: MapData['tiles'] = new Array(width * height).fill('grass');
  for (let x = 0; x < width; x++) tiles[22 * width + x] = 'road';
  return { width, height, tiles, initialRoads: Array.from({ length: width }, (_, x) => ({ cell: { x, y: 22 }, type: 'carrer' as const, bikeLane: false })),
    initialBuildings: [], initialItems: [], landmarks: [], districts: [], riverPath: [] };
}
const festaMajor = events.find(event => event.id === 'festa_major')!;
const settings = { ...config, protagonists: [] };

describe('calendar and festivals (task 019)', () => {
  it('starts on Monday 1 May and names days in Catalan', () => {
    expect(dateOf(0)).toEqual({ month: 5, day: 1 });
    expect(formatDate(0)).toBe('Dilluns, 1 de maig');
    expect(formatDate(8)).toBe('Dimarts, 9 de maig');
    expect(formatDate(31)).toBe('Dijous, 1 de juny');
  });
  it('knows the next festival, when it is active and when preparations open', () => {
    const engine = new Engine(map(), settings);
    const start = festivalStartDay(festaMajor);
    expect(start).toBe(festaMajor.day - 1);
    engine.state.time.day = start - 2;
    let status = festivalStatus(engine.state);
    expect(status.next?.id).toBe('festa_major');
    expect(status.daysUntil).toBe(2);
    expect(status.preparing?.id).toBe('festa_major');
    engine.state.time.day = start + 1;
    status = festivalStatus(engine.state);
    expect(status.active?.id).toBe('festa_major');
    expect(status.activeDay).toBe(2);
    engine.state.time.day = 0;
    expect(festivalStatus(engine.state).preparing).toBeNull();
  });
  it('a festival makes the centre noisier at night, shops earn more and more people go out', () => {
    const engine = new Engine(map(), settings);
    engine.state.buildings.push({ uid: 'shop', cell: { x: 16, y: 21 }, zone: 'commercial', density: 1, residents: 0, jobs: 4, occupancy: 1, satisfaction: 60 });
    const quiet = engine.computeLayers('nit').noise[23 * 40 + 16];
    const income = getEconomy(engine.state, config).income;
    engine.state.time.day = festivalStartDay(festaMajor);
    expect(engine.computeLayers('nit').noise[23 * 40 + 16]).toBeGreaterThan(quiet + 10);
    expect(getEconomy(engine.state, config).income).toBeGreaterThan(income);
    expect(visitorsMultiplier(engine.state)).toBeGreaterThan(1);
  });
  it('preparations are bought only in the week before, once, and change the festival', () => {
    const engine = new Engine(map(), settings);
    engine.state.money = 10_000;
    const cleaning = festaMajor.preparations.find(entry => entry.id === 'fm_neteja_reforcada')!;
    expect(buyPreparation(engine.state, cleaning.id)).toBeNull(); // day 0: too early
    engine.state.time.day = festivalStartDay(festaMajor) - 3;
    expect(buyPreparation(engine.state, cleaning.id)?.id).toBe(cleaning.id);
    expect(engine.state.money).toBe(10_000 - cleaning.cost);
    expect(buyPreparation(engine.state, cleaning.id)).toBeNull();
    engine.state.time.day = festivalStartDay(festaMajor);
    const withCleaning = engine.computeLayers('tarda').cleanliness[23 * 40 + 16];
    engine.state.preparations = [];
    expect(engine.computeLayers('tarda').cleanliness[23 * 40 + 16]).toBeLessThan(withCleaning);
  });
  it('jumps to the morning the next festival starts', () => {
    const engine = new Engine(map(), settings);
    engine.skipToFestival();
    expect(engine.state.time.day).toBe(festivalStartDay(festaMajor));
    expect(festivalStatus(engine.state).active?.id).toBe('festa_major');
  });
});
