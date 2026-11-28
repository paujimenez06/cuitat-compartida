import type { CatalogCategory, CatalogItem, GameState, Policy, ZoneType } from '../../core/contracts';
import type { EventBus } from '../../core/events';
import { element } from '../common';
import { DemandBars } from '../DemandBars';
import { CATEGORIES, ICONS, MILESTONES, button, milestoneName, money } from '../shared';
import { toolIcon } from './icons';
import './asset-drawer.css';

export interface DrawerView {
  state: GameState;
  category: CatalogCategory | null;
  toolId: string | null;
  panelOpen: boolean;
}
interface AssetCard { node: HTMLButtonElement; milestone: string }

/** Available choices first; future unlocks are grouped rather than mixed into the working row. */
export class AssetDrawer {
  readonly root = element('div', 'game-palette');
  private readonly demand = new DemandBars();
  private readonly abort = new AbortController();

  constructor(private readonly bus: EventBus, private readonly catalog: readonly CatalogItem[], private readonly policies: readonly Policy[],
    private readonly handlers: { policy(id: string): void; notify(text: string): void; warn?(text: string): void; dismiss?(): void }) {
    this.root.setAttribute('aria-label', 'Catàleg de construcció');
    document.addEventListener('pointerdown', event => {
      if (this.root.hidden || !(event.target instanceof Element) || !event.target.closest('#stage')) return;
      this.hide(); this.handlers.dismiss?.();
    }, { capture: true, signal: this.abort.signal });
  }

  hide(): void { this.root.hidden = true; }
  updateDemand(values: Record<ZoneType, number>): void { this.demand.update(values); }

  render({ state, category, toolId, panelOpen }: DrawerView): void {
    const unlocked = (milestone: string) => MILESTONES.indexOf(state.milestone) >= MILESTONES.indexOf(milestone);
    this.demand.destroy();
    this.root.replaceChildren();
    this.root.hidden = !category || panelOpen || Boolean(toolId);
    if (!category) return;
    // Category tab on the left of the catalog, like a build menu header.
    const head = element('div', 'game-palette-head');
    const drawing = toolIcon(category);
    if (drawing) head.append(drawing);
    head.append(element('strong', '', CATEGORIES.find(([id]) => id === category)?.[1] ?? ''));
    head.setAttribute('aria-hidden', 'true');
    this.root.append(head);
    if (category === 'zones') {
      const demand = element('section', 'game-zone-demand');
      demand.append(element('strong', '', 'Demanda de zones'));
      this.demand.mount(demand); this.root.append(demand);
    }
    const cards: AssetCard[] = [];
    const entries = category === 'policies' ? this.policies : this.catalog.filter(item => item.category === category);
    for (const entry of entries) {
      const policy = category === 'policies' ? entry as Policy : null;
      const item = policy ? null : entry as CatalogItem;
      const locked = !unlocked(entry.unlockMilestone);
      const active = Boolean(policy && state.activePolicies.some(p => p.id === policy.id));
      const cost = policy ? `${money(policy.costPerMinute - policy.incomePerMinute)}/min` : money(item!.cost);
      const node = button('', 'game-catalog-item', () => {
        if (locked) { (this.handlers.warn ?? this.handlers.notify)(`🔒 Encara no: es desbloqueja a ${milestoneName(entry.unlockMilestone)}.`); return; }
        if (policy) { this.handlers.policy(policy.id); return; }
        if (item!.id === 'bridge') {
          this.handlers.notify('Tria Carrer i traça una línia sobre el riu; cada casella de pont costa ' + money(item!.cost) + '.');
          this.bus.emit('toolSelected', { itemId: 'carrer' }); return;
        }
        this.bus.emit('toolSelected', { itemId: entry.id });
      });
      node.setAttribute('aria-disabled', String(locked));
      node.dataset.asset = entry.id;
      node.dataset.category = category;
      if (policy) { node.setAttribute('role', 'switch'); node.setAttribute('aria-checked', String(active)); }
      else node.setAttribute('aria-pressed', String(entry.id === toolId));
      const icon = element('span', 'game-catalog-icon', policy ? active ? '●' : '○' : ICONS[entry.id] ?? '◆');
      icon.setAttribute('aria-hidden', 'true');
      if (policy && active) node.classList.add('is-active');
      node.append(icon, element('span', 'game-catalog-name', entry.name),
        element('small', 'game-catalog-size', item ? `${item.size.width}×${item.size.height}` : 'Tota la ciutat'),
        element('small', 'game-catalog-price', cost));
      if (item?.description) node.title = item.description;
      cards.push({ node, milestone: entry.unlockMilestone });
    }
    if (category === 'zones') cards.push({ milestone: 'poble', node: button('Treure zona', 'game-catalog-item game-drawer-action', () => this.bus.emit('toolSelected', { itemId: 'unpaint_zone' })) });
    if (category === 'transport') {
      const line = button('Línia de bus', 'game-catalog-item game-drawer-action', () => {
        if (!unlocked('vila')) { (this.handlers.warn ?? this.handlers.notify)('🔒 Encara no: les línies de bus es desbloquegen a Vila.'); return; }
        this.bus.emit('toolSelected', { itemId: 'bus_line' });
      });
      line.setAttribute('aria-disabled', String(!unlocked('vila')));
      line.append(element('small', '', 'Tria parades en ordre'));
      cards.unshift({ node: line, milestone: 'vila' });
      if (state.busLines.length) cards.push({ milestone: 'poble', node: button(`Les línies (${state.busLines.length})`, 'game-catalog-item game-drawer-action', () => this.bus.emit('toolSelected', { itemId: 'bus_line' })) });
    }
    for (const card of cards.filter(card => unlocked(card.milestone))) this.root.append(card.node);
    for (const milestone of MILESTONES) {
      const future = cards.filter(card => card.milestone === milestone && !unlocked(milestone));
      if (!future.length) continue;
      const group = element('details', 'game-upcoming');
      const label = `Properament (${milestoneName(milestone)})`;
      const summary = element('summary', 'game-upcoming-summary');
      summary.append(element('span', '', label), element('span', 'game-upcoming-count', String(future.length)));
      summary.setAttribute('aria-label', `${label} · ${future.length} elements`);
      const contents = element('div', 'game-upcoming-cards'); contents.append(...future.map(card => card.node));
      group.append(summary, contents); this.root.append(group);
    }
  }

  destroy(): void { this.abort.abort(); this.demand.destroy(); this.root.remove(); }
}
