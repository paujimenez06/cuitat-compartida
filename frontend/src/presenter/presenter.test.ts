import { afterEach, describe, expect, it } from 'vitest';
import { applyImpacts } from '../civic';
import { testEngine } from '../civic/test-support';
import type { GameState } from '../core/contracts';
import { CAMERA_CODES } from '../render/cameraKeys';
import { shortcutFor } from '../app/shortcuts';
import { RULES, complaints, lleidaState, marracoReason, reachEnding, startAplec, startFog, summonMarraco, tick, wakeMarraco, type GroupImpact } from '../lleida/events';
import { PRESENTER_KEYS, TUTORIAL, presenterAction, seedDemoIncidents, tutorialMove } from './script';

const engines: ReturnType<typeof testEngine>[] = [];
afterEach(() => engines.splice(0).forEach(engine => engine.dispose()));
function setup(): GameState {
  const engine = testEngine();
  engines.push(engine);
  return engine.state;
}
const impactsOf = (state: GameState) => (list: GroupImpact[], cause: string) =>
  void applyImpacts(state, list.map(impact => ({ ...impact, memory: cause })), cause);

describe('presentation triggers (Lleida moments on demand)', () => {
  it('brings the fog in on demand, whatever the season', () => {
    const state = setup();
    startFog(state, impactsOf(state));
    expect(lleidaState(state).fog).not.toBeNull();
    expect(state.incomeModifiers?.some(m => m.id === 'boira')).toBe(true);
  });

  it('starts the Aplec del Caragol at any population, cashing the visitors once per opening', () => {
    const state = setup();
    const money = state.money;
    expect(startAplec(state)).toBe(true);
    expect(lleidaState(state).aplec).toBe('decision');
    expect(state.money).toBe(money + RULES.aplecIncome);
    expect(startAplec(state)).toBe(false);
    expect(state.money).toBe(money + RULES.aplecIncome);
  });

  it('the tick still opens the Aplec by itself at 500 inhabitants', () => {
    const state = setup();
    const signals = tick(state, { seconds: 1, season: 'estiu', population: RULES.aplecPopulation, random: () => 0.99, impacts: impactsOf(state) });
    expect(signals.aplecStarted).toBe(true);
    expect(lleidaState(state).aplec).toBe('decision');
  });

  it('reaches "Lleida t’estima" and awards it', () => {
    const state = setup();
    reachEnding(state);
    expect(lleidaState(state).ending).toBe(true);
    expect(lleidaState(state).achievements).toContain('lleida_testima');
  });

  it('seeds spread-out incidents so Lo Marraco can come, and wakes it from its rest', () => {
    const state = setup();
    state.incidents = [];
    expect(marracoReason(state)).not.toBeNull();
    const added = seedDemoIncidents(state);
    expect(added).toBeGreaterThanOrEqual(RULES.marracoComplaints);
    expect(complaints(state)).toBeGreaterThanOrEqual(RULES.marracoComplaints);
    for (const a of state.incidents) for (const b of state.incidents)
      if (a !== b) expect(Math.abs(a.cell.x - b.cell.x) + Math.abs(a.cell.y - b.cell.y)).toBeGreaterThanOrEqual(3);
    expect(marracoReason(state)).toBeNull();
    expect(summonMarraco(state, impactsOf(state))).toBe(added);
    // Resting now; the presenter can wake it for a second show.
    seedDemoIncidents(state);
    expect(marracoReason(state)).toMatch(/descansa/);
    wakeMarraco(state);
    expect(marracoReason(state)).toBeNull();
  });

  it('never seeds more than asked for', () => {
    const state = setup();
    state.incidents = [];
    seedDemoIncidents(state, 2);
    expect(state.incidents.length).toBeLessThanOrEqual(2);
  });
});

describe('presenter keys', () => {
  it('use letters that no game or camera shortcut uses', () => {
    for (const code of Object.keys(PRESENTER_KEYS)) {
      expect(CAMERA_CODES.has(code)).toBe(false);
      expect(shortcutFor({ code, key: code.slice(3).toLowerCase(), ctrlKey: false, metaKey: false, altKey: false, shiftKey: false }, false)).toBeNull();
      expect(code).not.toBe('KeyH');
      expect(code).not.toBe('KeyL');
    }
  });
  it('stay quiet while typing or with modifiers', () => {
    expect(presenterAction({ code: 'KeyB' }, false)).toBe('fog');
    expect(presenterAction({ code: 'KeyB' }, true)).toBeNull();
    expect(presenterAction({ code: 'KeyB', ctrlKey: true }, false)).toBeNull();
    expect(presenterAction({ code: 'KeyZ' }, false)).toBeNull();
  });
  it('the tutorial follows a presentation clicker and the arrows', () => {
    expect(tutorialMove('PageDown')).toBe(1);
    expect(tutorialMove('ArrowRight')).toBe(1);
    expect(tutorialMove('PageUp')).toBe(-1);
    expect(tutorialMove('Escape')).toBe(0);
    expect(tutorialMove('KeyW')).toBeNull();
  });
});

describe('presentation tutorial', () => {
  it('has short Catalan steps, each with a title and a valid target selector', () => {
    expect(TUTORIAL.length).toBeGreaterThanOrEqual(10);
    for (const step of TUTORIAL) {
      expect(step.title.length).toBeGreaterThan(3);
      expect(step.text.length).toBeLessThan(260);
      if (step.target) expect(step.target).toMatch(/^\.[\w-]+(\.[\w-]+)*$/);
    }
  });
  it('lets the audience try the Lleida moments and ends on the missions', () => {
    const actions = TUTORIAL.flatMap(step => step.try?.map(t => t.action) ?? []);
    expect(actions).toEqual(expect.arrayContaining(['fog', 'marraco', 'aplec', 'ending']));
    expect(TUTORIAL.at(-1)!.target).toBe('.game-mission');
  });
});
