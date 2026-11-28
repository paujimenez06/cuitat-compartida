/** @vitest-environment happy-dom */
// Task 021: DOM tests of the split game UI (happy-dom, no real browser).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { map } from '../config';
import type { GameState } from '../core/contracts';
import { EventBus } from '../core/events';
import { createGame, defaultConfig } from '../engine';
import { GameUI } from './GameUI';
import { StatusBar } from './hud/StatusBar';
import { Toasts } from './notify/Toasts';
import { PanelHost } from './panels/PanelHost';
import { AssetDrawer } from './toolbar/AssetDrawer';
import type { UIActions } from './shared';

const state = (): GameState => createGame(map, defaultConfig);
const actions = (): UIActions => ({ speed: vi.fn(), save: vi.fn(), reset: vi.fn(), quality: vi.fn(), cancel: vi.fn(), policy: vi.fn(),
  mandate: vi.fn(), addBusStop: vi.fn(), createBus: vi.fn(), removeBus: vi.fn(), decisionClosed: vi.fn() });
const visible = (node: HTMLElement): boolean => !node.hidden && !node.closest('[hidden]');

// happy-dom has no `Option` constructor (browsers do); a tiny stand-in for the layer pickers.
(globalThis as { Option?: unknown }).Option ??= function Option(text = '', value = '') {
  const option = document.createElement('option'); option.text = text; option.value = value; return option;
};

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

describe('PanelHost', () => {
  it('opening a panel closes the previous one and runs its cleanups', () => {
    const host = new PanelHost(() => {});
    document.body.append(host.root);
    const closed = vi.fn();
    host.open('building', 'Un lloc').body.append(document.createTextNode('casa'));
    host.onClose(closed);
    const { body } = host.open('conflict', 'Conflicte');
    body.append(document.createTextNode('plaça'));
    expect(closed).toHaveBeenCalledOnce();
    expect(host.current()).toBe('conflict');
    expect(document.querySelectorAll('.game-sheet').length).toBe(1);
    expect(host.root.textContent).toContain('plaça');
    expect(host.root.textContent).not.toContain('casa');
    host.close();
    expect(host.current()).toBeNull();
    expect(host.root.hidden).toBe(true);
  });
});

describe('Toasts', () => {
  it('shows the text and hides it after the duration', () => {
    vi.useFakeTimers();
    const toasts = new Toasts(1000);
    toasts.push('Partida desada.', { priority: 'info' });
    expect(toasts.root.textContent).toBe('Partida desada.');
    expect(toasts.root.classList.contains('visible')).toBe(true);
    vi.advanceTimersByTime(1001);
    expect(toasts.root.classList.contains('visible')).toBe(false);
  });
});

describe('StatusBar', () => {
  it('paints money and population', () => {
    const game = state();
    game.money = 8562;
    game.buildings = [{ ...game.buildings[0], residents: 917 } as GameState['buildings'][number]].filter(Boolean);
    const bar = new StatusBar(new EventBus(), { speed: vi.fn(), showTaxes: vi.fn(), showFestival: vi.fn(), happinessOpened: vi.fn() }, new AbortController().signal);
    bar.update(game, { net: 10 }, 0);
    expect(bar.root.querySelector('[data-stat=money]')!.textContent).toBe((8562).toLocaleString('ca-ES', { maximumFractionDigits: 0 }) + ' €');
    expect(bar.root.querySelector('[data-stat=income]')!.textContent).toContain('/min');
    const residents = game.buildings.reduce((sum, building) => sum + building.residents, 0);
    expect(bar.root.querySelector('[data-stat=population]')!.textContent).toBe(`♟ ${residents.toLocaleString('ca-ES')}`);
    bar.destroy();
  });
});

describe('AssetDrawer', () => {
  it('draws one card per item of the category', () => {
    const game = state();
    const drawer = new AssetDrawer(new EventBus(), defaultConfig.catalog, defaultConfig.policies, { policy: vi.fn(), notify: vi.fn() });
    drawer.render({ state: game, category: 'services', toolId: null, panelOpen: false });
    const services = defaultConfig.catalog.filter(item => item.category === 'services');
    expect(services.length).toBeGreaterThan(0);
    expect(drawer.root.querySelectorAll('.game-catalog-item').length).toBe(services.length);
    expect(drawer.root.hidden).toBe(false);
    drawer.render({ state: game, category: 'services', toolId: null, panelOpen: true });
    expect(drawer.root.hidden).toBe(true);
  });
});

describe('GameUI', () => {
  const make = () => {
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, actions());
    ui.update(state(), { net: 0 }, {}, 0);
    return ui;
  };

  it('keeps one side panel open at a time', () => {
    const ui = make();
    ui.showTaxes(); // needs previewTaxes: absent, so nothing opens
    ui.showBuilding(state().buildings[0] ?? { uid: 'b', zone: 'residential', density: 1, residents: 3, jobs: 0, satisfaction: 70 } as GameState['buildings'][number]);
    ui.openCustomSheet('Conflicte', 'conflict', body => body.append(document.createTextNode('La plaça')));
    const open = [...document.querySelectorAll<HTMLElement>('.game-sheet')].filter(visible);
    expect(open.length).toBe(1);
    expect(open[0].textContent).toContain('La plaça');
    ui.destroy();
  });

  it('closeAll() closes the panel and the category drawer', () => {
    const ui = make();
    const drawer = document.querySelector<HTMLElement>('.game-palette')!;
    expect(visible(drawer)).toBe(true); // "Carrers" is open at the start
    ui.openCustomSheet('Conflicte', 'conflict', () => {});
    ui.closeAll();
    expect(visible(document.querySelector<HTMLElement>('.game-sheet')!)).toBe(false);
    expect(visible(drawer)).toBe(false);
    expect(document.querySelector('.game-tabs [aria-pressed=true]')).toBeNull();
    ui.destroy();
  });

  it('toggleLayers() opens and closes the layer picker', () => {
    const ui = make();
    ui.toggleLayers();
    expect(document.querySelector('.layer-rail')!.classList.contains('is-open')).toBe(true);
    expect(visible(document.querySelector<HTMLElement>('.game-sheet')!)).toBe(false);
    expect(document.querySelector('[aria-label="Capa de la ciutat"]')).not.toBeNull();
    ui.toggleLayers();
    expect(document.querySelector('.layer-rail')!.classList.contains('is-open')).toBe(false);
    ui.destroy();
  });

  it('closing a decision tells the app (decisionClosed)', () => {
    const acts = actions();
    const ui = new GameUI(document.body, new EventBus(), defaultConfig.catalog, defaultConfig.policies, acts);
    ui.update(state(), { net: 0 }, {}, 0);
    ui.showDecision({ title: 'Terrassa', detail: '1 casella', reason: null, forecast: { byGroup: {}, byProtagonist: {} }, confirm: vi.fn() });
    expect(document.querySelector('.game-sheet h2')!.textContent).toBe('Terrassa');
    ui.closePanels();
    expect(acts.decisionClosed).toHaveBeenCalledOnce();
    ui.destroy();
  });

  it('accepts a notice priority (used by task 026)', () => {
    const ui = make();
    ui.notify('✓ Missió feta', { priority: 'reward' });
    expect(document.querySelector('.game-toast')!.textContent).toBe('✓ Missió feta');
    ui.destroy();
  });
});
