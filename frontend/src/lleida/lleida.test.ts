import { afterEach, describe, expect, it } from 'vitest';
import { applyImpacts } from '../civic';
import { testEngine } from '../civic/test-support';
import type { GameState } from '../core/contracts';
import { RULES, blowFog, decideAplec, fogAmount, lightFog, lleidaState, marracoReason, summonMarraco, tick, type GroupImpact } from './events';
import { cityFacts, frontPage } from './newspaper';
import { isFoliage, seasonOf, seasonTint } from './seasons';

const engines: ReturnType<typeof testEngine>[] = [];
afterEach(() => engines.splice(0).forEach(engine => engine.dispose()));
function setup(): GameState {
  const engine = testEngine();
  engines.push(engine);
  return engine.state;
}
const impactsOf = (state: GameState) => (list: GroupImpact[], cause: string) =>
  void applyImpacts(state, list.map(impact => ({ ...impact, memory: cause })), cause);
const input = (state: GameState, extra: Partial<Parameters<typeof tick>[1]> = {}) =>
  ({ seconds: 1, season: 'hivern' as const, population: 0, random: () => 0.99, impacts: impactsOf(state), ...extra });

describe('seasons', () => {
  it('follows the calendar months', () => {
    expect(seasonOf(1)).toBe('hivern');
    expect(seasonOf(4)).toBe('primavera');
    expect(seasonOf(7)).toBe('estiu');
    expect(seasonOf(10)).toBe('tardor');
    expect(seasonOf(12)).toBe('hivern');
  });
  it('turns leaves orange in autumn and leaves buildings alone', () => {
    const autumn = seasonTint('tardor')!;
    expect(isFoliage(0x4c834f)).toBe(true);
    const leaf = autumn(0x4c834f);
    expect((leaf >> 16) & 255).toBeGreaterThan((leaf >> 8) & 255); // more red than green
    expect(autumn(0xe5dccb)).toBe(0xe5dccb);
    expect(seasonTint('primavera')).toBeNull();
  });
});

describe('fog', () => {
  it('rolls every two minutes, costs income while it lasts and can be blown away', () => {
    const state = setup();
    tick(state, input(state, { seconds: RULES.fogCheckSeconds, random: () => 0 }));
    expect(lleidaState(state).fog).not.toBeNull();
    expect(state.incomeModifiers.some(modifier => modifier.id === 'boira')).toBe(true);
    expect(fogAmount(state)).toBeGreaterThan(0);
    for (let i = 0; i < RULES.blowsToClear - 1; i++) expect(blowFog(state, impactsOf(state))).toBe(false);
    expect(blowFog(state, impactsOf(state))).toBe(true);
    expect(lleidaState(state).fog).toBeNull();
    expect(state.incomeModifiers.some(modifier => modifier.id === 'boira')).toBe(false);
    expect(lleidaState(state).achievements).toContain('bufador');
  });
  it('never comes in summer', () => {
    const state = setup();
    tick(state, input(state, { seconds: RULES.fogCheckSeconds, season: 'estiu', random: () => 0 }));
    expect(lleidaState(state).fog).toBeNull();
  });
  it('lamps cost money and shorten it', () => {
    const state = setup();
    tick(state, input(state, { seconds: RULES.fogCheckSeconds, random: () => 0 }));
    state.money = 1000;
    expect(lightFog(state)).toBeNull();
    expect(state.money).toBe(1000 - RULES.lampsCost);
    expect(lleidaState(state).fog!.remaining).toBeLessThanOrEqual(RULES.lampsSeconds);
  });
});

describe('Lo Marraco', () => {
  it('needs enough complaints and scares the open incidents away', () => {
    const state = setup();
    expect(marracoReason(state)).toMatch(/queixes/);
    state.incidents = [0, 1, 2].map(i => ({ id: `i${i}`, type: 'litter', cell: { x: i, y: 0 }, description: '', responses: [] }));
    expect(marracoReason(state)).toBeNull();
    expect(summonMarraco(state, impactsOf(state))).toBe(3);
    expect(state.incidents).toHaveLength(0);
    expect(marracoReason(state)).toMatch(/descansa/);
  });
});

describe('Aplec del Caragol', () => {
  it('starts once with the population and the bins earn the achievement', () => {
    const state = setup();
    const money = state.money;
    expect(tick(state, input(state, { population: RULES.aplecPopulation })).aplecStarted).toBe(true);
    expect(state.money).toBe(money + RULES.aplecIncome);
    expect(tick(state, input(state, { population: RULES.aplecPopulation })).aplecStarted).toBeUndefined();
    expect(decideAplec(state, 'bins', impactsOf(state))).toBeNull();
    expect(lleidaState(state).achievements).toContain('caragol_dor');
    expect(decideAplec(state, 'ban', impactsOf(state))).not.toBeNull();
  });
});

describe('newspaper', () => {
  it('headlines the parks-without-doctors contrast', () => {
    const state = setup();
    state.items = [0, 1, 2, 3, 4, 5, 6].map(i => ({ uid: `p${i}`, itemId: 'small_park', cell: { x: i, y: 0 } })) as GameState['items'];
    const page = frontPage(cityFacts(state, 120), 3);
    expect(page.headline).toBe("L'alcaldia construeix 7 parcs, però segueix sense haver-hi cap centre mèdic");
    expect(page.briefs.length).toBeGreaterThan(1);
  });
});

describe("Lleida t'estima", () => {
  it('shows once when coexistence reaches 90 %', () => {
    const state = setup();
    state.indicators.coexistence = 95;
    expect(tick(state, input(state, { population: RULES.endingPopulation })).ending).toBe(true);
    expect(tick(state, input(state, { population: RULES.endingPopulation })).ending).toBeUndefined();
  });
});

describe('adoptCity', () => {
  it('skips the Aplec for a city opened already past 500, unless forced', async () => {
    const { adoptCity, lleidaState } = await import('./events');
    const big = { time: { day: 1 } } as unknown as import('../core/contracts').GameState;
    adoptCity(big, 800);
    expect(lleidaState(big).aplec).toBe('done');
    const forced = { time: { day: 1 } } as unknown as import('../core/contracts').GameState;
    adoptCity(forced, 800, true);
    expect(lleidaState(forced).aplec).toBe('pending');
    const small = { time: { day: 1 } } as unknown as import('../core/contracts').GameState;
    adoptCity(small, 120);
    expect(lleidaState(small).aplec).toBe('pending');
    adoptCity(small, 900); // already known: growing past 500 later still starts it
    expect(lleidaState(small).aplec).toBe('pending');
  });
});
