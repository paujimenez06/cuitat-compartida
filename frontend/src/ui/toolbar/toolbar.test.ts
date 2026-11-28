/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { map, catalog, policies } from '../../config';
import { createGame } from '../../engine';
import { EventBus } from '../../core/events';
import { AssetDrawer } from './AssetDrawer';
import { Toolbar, type ToolbarHandlers } from './Toolbar';

const handlers = (): ToolbarHandlers => ({ category: vi.fn(), move: vi.fn(), undo: vi.fn(), walk: vi.fn(), demolish: vi.fn(), quality: vi.fn(), mandate: vi.fn(), save: vi.fn(), reset: vi.fn() });
const dispose: Array<() => void> = [];
afterEach(() => { dispose.splice(0).forEach(off => off()); document.body.replaceChildren(); vi.useRealTimers(); });
function drawer(category: 'services' | 'zones' | 'transport' | 'policies' = 'services') {
  const game = createGame(map), bus = new EventBus(), dismiss = vi.fn(), policy = vi.fn();
  const view = new AssetDrawer(bus, catalog, policies, { policy, notify: vi.fn(), dismiss });
  dispose.push(() => view.destroy()); document.body.append(view.root);
  view.render({ state: game, category, toolId: null, panelOpen: false });
  return { view, game, bus, dismiss, policy };
}

describe('Toolbar', () => {
  it('sets aria-pressed before invoking the category callback without an update', () => {
    const actions = handlers(); let toolbar: Toolbar;
    actions.category = vi.fn(id => {
      expect(toolbar.tabs.querySelector(`[data-category=${id}]`)?.getAttribute('aria-pressed')).toBe('true');
    });
    toolbar = new Toolbar(actions); dispose.push(() => toolbar.destroy());
    toolbar.tabs.querySelector<HTMLButtonElement>('[data-category=services]')!.click();
    expect(actions.category).toHaveBeenCalledWith('services');
    expect(toolbar.tabs.querySelectorAll('[aria-pressed=true]')).toHaveLength(1);
  });
  it('toggles the active category off and exposes seven categories and two tools', () => {
    const toolbar = new Toolbar(handlers()); dispose.push(() => toolbar.destroy());
    const tab = toolbar.tabs.querySelector<HTMLButtonElement>('[data-category=zones]')!;
    tab.click(); tab.click(); expect(tab.getAttribute('aria-pressed')).toBe('false');
    expect(toolbar.tabs.querySelectorAll('button')).toHaveLength(9);
    expect(toolbar.tabs.querySelectorAll('[data-category]')).toHaveLength(7);
    expect(toolbar.utilities.children).toHaveLength(0); expect(toolbar.utilities.hidden).toBe(true);
    for (const button of toolbar.tabs.querySelectorAll('button')) expect(button.title).not.toBe('');
  });
  it('preserves undo enablement and delegates demolition and undo', () => {
    const actions = handlers(), toolbar = new Toolbar(actions); dispose.push(() => toolbar.destroy());
    const undo = toolbar.tabs.querySelector<HTMLButtonElement>('[data-action=undo]')!;
    expect(undo.disabled).toBe(true); toolbar.setUndo('Una plaça'); undo.click();
    expect(undo.title).toBe('Desfer: Una plaça'); expect(actions.undo).toHaveBeenCalledOnce();
    toolbar.tabs.querySelector<HTMLButtonElement>('[data-action=demolish]')!.click(); expect(actions.demolish).toHaveBeenCalledOnce();
  });
  it('shows labels after 500ms, cancels on movement and suppresses selection on hold', () => {
    vi.useFakeTimers(); const actions = handlers(), toolbar = new Toolbar(actions); dispose.push(() => toolbar.destroy());
    document.body.append(toolbar.tabs);
    const tab = toolbar.tabs.querySelector<HTMLButtonElement>('[data-category=services]')!;
    tab.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 10, clientY: 10 }));
    toolbar.tabs.querySelector('[data-category=zones]')!.dispatchEvent(new FocusEvent('blur'));
    vi.advanceTimersByTime(499); expect(document.querySelector('[role=tooltip]')).toBeNull();
    vi.advanceTimersByTime(1); expect(document.querySelector('[role=tooltip]')?.textContent).toBe('Serveis');
    tab.dispatchEvent(new PointerEvent('pointerup')); tab.click(); expect(actions.category).not.toHaveBeenCalled();
    tab.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 10, clientY: 10 }));
    tab.dispatchEvent(new PointerEvent('pointermove', { clientX: 30, clientY: 10 }));
    vi.advanceTimersByTime(600); expect(document.querySelector('[role=tooltip]')).toBeNull();
    tab.dispatchEvent(new PointerEvent('pointercancel')); toolbar.destroy(); expect(vi.getTimerCount()).toBe(0);
  });
});

describe('AssetDrawer', () => {
  it('renders available assets before all locked groups, regardless of catalog order', () => {
    const { view } = drawer(); const children = [...view.root.children].filter(node => !node.matches('.game-palette-head'));
    const firstFuture = children.findIndex(node => node.matches('details'));
    expect(firstFuture).toBeGreaterThan(0);
    expect(children.slice(0, firstFuture).every(node => node.matches('[aria-disabled=false]'))).toBe(true);
    expect(children.slice(firstFuture).every(node => node.matches('details'))).toBe(true);
    expect(view.root.querySelectorAll('.game-catalog-item')).toHaveLength(catalog.filter(item => item.category === 'services').length);
  });
  it('collapses Properament by default, reports exact counts and never activates locked cards', () => {
    const { view, bus, game } = drawer(); const selected = vi.fn(); bus.on('toolSelected', selected);
    const groups = [...view.root.querySelectorAll('details')]; expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) {
      expect(group.open).toBe(false); expect(group.querySelector('summary')!.textContent).toContain('Properament (');
      expect(Number(group.querySelector('.game-upcoming-count')!.textContent)).toBe(group.querySelectorAll('.game-catalog-item').length);
      group.open = true; group.querySelector<HTMLButtonElement>('button')!.click();
    }
    expect(selected).not.toHaveBeenCalled();
    game.milestone = 'capital'; view.render({ state: game, category: 'services', toolId: null, panelOpen: false });
    expect(view.root.querySelector('details')).toBeNull();
  });
  it('shows demand only in Zones and keeps live values while changing categories', () => {
    const { view, game } = drawer(); view.updateDemand({ residential: 72, commercial: 18, work: 91 });
    expect(view.root.querySelector('[aria-label="Demanda de zones"]')).toBeNull();
    view.render({ state: game, category: 'zones', toolId: null, panelOpen: false });
    expect([...view.root.querySelectorAll('[role=meter]')].map(node => node.getAttribute('aria-valuenow'))).toEqual(['72.0','18.0','91.0']);
    view.updateDemand({ residential: 45, commercial: 30, work: 80 });
    expect(view.root.querySelector('[aria-label=Residencial]')!.getAttribute('aria-valuenow')).toBe('45.0');
    view.render({ state: game, category: 'transport', toolId: null, panelOpen: false }); expect(view.root.querySelector('[role=meter]')).toBeNull();
    view.render({ state: game, category: 'zones', toolId: null, panelOpen: false });
    expect(view.root.querySelector('[aria-label=Residencial]')!.getAttribute('aria-valuenow')).toBe('45.0');
  });
  it('groups the locked bus tool under Vila and moves it to the working row when unlocked', () => {
    const { view, game } = drawer('transport');
    expect(view.root.querySelector('details .game-drawer-action')?.textContent).toContain('Línia de bus');
    game.milestone = 'vila'; view.render({ state: game, category: 'transport', toolId: null, panelOpen: false });
    expect(view.root.querySelector(':scope > .game-drawer-action')?.textContent).toContain('Línia de bus');
  });
  it('includes sizes/prices, selects items and delegates policies', () => {
    const { view, game, bus, policy } = drawer(); const selected = vi.fn(); bus.on('toolSelected', selected);
    const card = view.root.querySelector<HTMLButtonElement>(':scope > .game-catalog-item')!;
    expect(card.querySelector('.game-catalog-size')?.textContent).toMatch(/\d+×\d+/);
    expect(card.querySelector('.game-catalog-price')?.textContent).toContain('€'); card.click(); expect(selected).toHaveBeenCalledOnce();
    game.milestone = 'capital'; view.render({ state: game, category: 'policies', toolId: null, panelOpen: false });
    view.root.querySelector<HTMLButtonElement>('[role=switch]')!.click(); expect(policy).toHaveBeenCalledOnce();
  });
  it('dismisses only on map pointerdown and removes the listener on destroy', () => {
    const { view, dismiss } = drawer(); const stage = document.createElement('div'); stage.id = 'stage';
    const canvas = document.createElement('canvas'); stage.append(canvas); document.body.append(stage);
    view.root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); expect(view.root.hidden).toBe(false);
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); expect(view.root.hidden).toBe(true); expect(dismiss).toHaveBeenCalledOnce();
    view.destroy(); canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); expect(dismiss).toHaveBeenCalledOnce();
  });
});
