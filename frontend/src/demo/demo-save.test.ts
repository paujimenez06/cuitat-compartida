import { describe, expect, it } from 'vitest';
import { COLECTIVOS, type GameState } from '../core/contracts';
import { deserialize, festivalStatus, formatDate, population, serialize } from '../engine';
import { DEMO_TERRACE_CELL, buildDemoSave } from './buildDemoSave';
import { canPlaceItem } from '../engine/grid';
import { catalog, map } from '../config';
import saved from './demo-save.json';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;

function expectDemoReady(state: GameState): void {
  expect(state.milestone).toBe('ciutat_petita');
  expect(population(state)).toBeGreaterThanOrEqual(500);
  const ids = state.protagonists.map(person => person.id);
  for (const id of ['montse', 'jordi', 'pau', 'laia', 'josep', 'amina']) expect(ids).toContain(id);
  expect(state.time.period).toBe('mati');
  // Final: Tuesday 9 May, the Festa Major in two days.
  expect(formatDate(state.time.day)).toBe('Dimarts, 9 de maig');
  expect(festivalStatus(state).next?.id).toBe('festa_major');
  expect(festivalStatus(state).daysUntil).toBe(2);
  expect(state.time.speed).toBe(1);
  expect(state.activeConflicts).toEqual([]);
  expect(COLECTIVOS.every(id => state.happiness.byGroup[id] >= 40)).toBe(true);
  // The scripted terrace must be placeable at the plaza.
  const terrace = catalog.find(item => item.id === 'terrace')!;
  expect(canPlaceItem(map, state.roads, state.items, DEMO_TERRACE_CELL, terrace, catalog)).toBe(true);
}

describe('demo save (GDD 16)', () => {
  it('the bundled demo-save.json is a Ciutat petita city ready for the jury demo', () => {
    expectDemoReady(deserialize(JSON.stringify(saved)));
  });

  // Slow (~1.5 s): only when regenerating the file.
  // WRITE_DEMO_SAVE=1 npx vitest run src/demo
  it.runIf(Boolean(env?.WRITE_DEMO_SAVE))('regenerates demo-save.json from the generator', async () => {
    const state = buildDemoSave();
    expectDemoReady(state);
    const fs: { writeFileSync(path: URL, data: string): void } = await import(/* @vite-ignore */ 'node:fs' as string);
    fs.writeFileSync(new URL('./demo-save.json', import.meta.url), serialize(state) + '\n');
  });
});
