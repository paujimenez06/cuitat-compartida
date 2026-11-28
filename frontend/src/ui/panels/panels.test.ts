/** @vitest-environment happy-dom */
// Task 025: one side panel, no duplicated titles, short animations (none with reduced motion), forecast list.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { map } from '../../config';
import { directorResponse } from '../../core/api-fixtures';
import type { GameState } from '../../core/contracts';
import { EventBus } from '../../core/events';
import { createGame, defaultConfig } from '../../engine';
import { ConflictCard } from '../ConflictCard';
import { GameUI } from '../GameUI';
import type { UIActions } from '../shared';
import { forecastRows, splitDetail } from './DecisionPanel';
import { PANEL_EXIT_MS, PanelHost } from './PanelHost';

const actions = (): UIActions => ({ speed: vi.fn(), save: vi.fn(), reset: vi.fn(), quality: vi.fn(), cancel: vi.fn(), policy: vi.fn(),
  mandate: vi.fn(), addBusStop: vi.fn(), createBus: vi.fn(), removeBus: vi.fn(), decisionClosed: vi.fn() });
const state = (): GameState => createGame(map, defaultConfig);
/** Panels a person can see: not hidden and not the exit-animation copy. */
const openPanels = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.game-sheet')]
  .filter(node => !node.hidden && !node.classList.contains('is-leaving'));
const setReducedMotion = (reduce: boolean): void => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }));
};

afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('one side panel (D1, H4)', () => {
  it('opening a conflict after a building leaves a single visible panel', () => {
    setReducedMotion(false);
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    const game = state();
    ui.update(game, { net: 0 }, {}, 0);
    ui.showBuilding(game.buildings[0]);
    ui.openCustomSheet(directorResponse.conflict.title, 'conflict', body => {
      const card = new ConflictCard(async () => null); card.mount(body); card.update({ conflict: directorResponse.conflict });
    });
    expect(openPanels()).toHaveLength(1);
    // Switching panels is instant: no exit copy between two panels.
    expect(document.querySelectorAll('.game-sheet.is-leaving')).toHaveLength(0);
    ui.destroy();
  });
});

describe('no duplicated title in conflicts (H8)', () => {
  it('the conflict title appears once, in the panel header with its subtitle', () => {
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    ui.update(state(), { net: 0 }, {}, 0);
    const { title } = directorResponse.conflict;
    ui.openCustomSheet(title, 'conflict', body => {
      const card = new ConflictCard(async () => null); card.mount(body); card.update({ conflict: directorResponse.conflict });
    });
    const panel = openPanels()[0];
    const titles = [...panel.querySelectorAll('h2, h3')].filter(node => node.textContent === title);
    expect(titles).toHaveLength(1);
    expect(panel.querySelector('.game-sheet-subtitle')!.textContent).toBe('Convivència · conflicte');
    expect(panel.querySelector('.civic-eyebrow')).toBeNull();
    ui.destroy();
  });

  it('outside the panel the card keeps its own title', () => {
    const card = new ConflictCard(async () => null); card.mount(document.body); card.update({ conflict: directorResponse.conflict });
    expect(document.querySelector('.civic-card h2')!.textContent).toBe(directorResponse.conflict.title);
  });
});

describe('animations (H6)', () => {
  it('slides in when it appears, plays a short exit copy on close, and the copy goes away', () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    const host = new PanelHost(() => {}); document.body.append(host.root);
    host.open('building', 'Casa');
    expect(host.root.classList.contains('is-entering')).toBe(true);
    host.open('conflict', 'Plaça');
    expect(host.root.classList.contains('is-entering')).toBe(false);
    host.close();
    expect(host.isOpen()).toBe(false);
    const ghost = document.querySelector<HTMLElement>('.game-sheet.is-leaving')!;
    expect(ghost.getAttribute('aria-hidden')).toBe('true');
    vi.advanceTimersByTime(PANEL_EXIT_MS + 50);
    expect(document.querySelector('.game-sheet.is-leaving')).toBeNull();
  });

  it('with prefers-reduced-motion there is no animation at all', () => {
    setReducedMotion(true);
    const host = new PanelHost(() => {}); document.body.append(host.root);
    host.open('building', 'Casa');
    expect(host.root.classList.contains('is-entering')).toBe(false);
    host.close();
    expect(document.querySelectorAll('.game-sheet')).toHaveLength(1);
  });
});

describe('forecast panel (UI-SPEC §1.3)', () => {
  it('splits the detail into chips and the scope sentence', () => {
    expect(splitDetail('1 caselles · 200 € · Afecta 3 cases: 0 ▲ · 3 ▼'))
      .toEqual({ chips: ['1 casella', '200 €'], scope: 'Afecta 3 cases: 0 ▲ · 3 ▼' });
    expect(splitDetail('Desactivar a tota la ciutat')).toEqual({ chips: ['Desactivar a tota la ciutat'], scope: null });
  });

  it('orders neighbours and groups by the size of the change and drops tiny ones', () => {
    const rows = forecastRows({ byGroup: { joves: 0.4, gent_gran: -2 }, byProtagonist: { montse: -2.5, pau: 0.1 }, protagonistNames: { montse: 'Montse' } });
    expect(rows.map(row => row.name)).toEqual(['Montse', 'Gent gran', 'Joves']);
  });

  it('shows header, chips, scope, blue/orange rows and both buttons', () => {
    const acts = actions();
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, acts);
    ui.update(state(), { net: 0 }, {}, 0);
    const terrace = defaultConfig.catalog.find(item => item.id === 'terrace')!;
    ui.showDecision({ title: terrace.name, detail: `1 caselles · 200 € · Afecta 3 cases: 0 ▲ · 3 ▼`, reason: null, confirm: vi.fn(),
      forecast: { byGroup: {}, byProtagonist: { montse: -2, pau: 0.4 }, protagonistNames: { montse: 'Montse', pau: 'Pau' } } });
    const panel = openPanels()[0];
    expect(panel.querySelector('.game-sheet-subtitle')!.textContent).toContain('Serveis');
    expect([...panel.querySelectorAll('.game-chip')].map(chip => chip.textContent)).toContain('200 €');
    expect(panel.querySelector('.game-scope')!.textContent).toBe('Afecta 3 cases: 0 ▲ · 3 ▼');
    expect(panel.querySelector('li.is-worse')!.textContent).toContain('Montse');
    expect(panel.querySelector('li.is-better')!.textContent).toContain('Pau');
    expect([...panel.querySelectorAll('.game-sheet-footer button')].map(node => node.textContent)).toEqual(['Cancel·lar', 'Confirmar']);
    ui.destroy();
  });
});
