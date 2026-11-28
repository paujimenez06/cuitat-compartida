import type { CatalogCategory } from '../../core/contracts';
import { element } from '../common';
import { CATEGORIES, button } from '../shared';
import { toolIcon } from './icons';
import './toolbar.css';

export interface ToolbarHandlers {
  category(id: CatalogCategory): void;
  move(): void;
  undo(): void;
  walk(): void;
  demolish(): void;
  quality(): void;
  mandate(): void;
  save(): void;
  reset(): void;
}

const CATEGORY_ICONS: Record<CatalogCategory, string> = {
  roads: '━', zones: '▦', services: '⛲', furniture: '▰', transport: '▣', monuments: '♜', policies: '☷',
};

const CATEGORY_BY_LABEL = new Map(CATEGORIES.map(([id, label]) => [label, id as string]));

/** Categories and editing tools. Selection is synchronous, independently of the HUD refresh. */
export class Toolbar {
  readonly tabs = element('nav', 'game-tabs');
  /** Kept as an empty compatibility mount; menu actions belong to the HUD menu. */
  readonly utilities = element('nav', 'game-utilities');
  readonly hint = element('div', 'game-tool-hint');
  private readonly undoButton: HTMLButtonElement;
  private category: CatalogCategory | null = null;
  private readonly abort = new AbortController();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private tooltip: HTMLElement | null = null;
  private held: HTMLButtonElement | null = null;
  private origin = { x: 0, y: 0 };
  private suppressClick = false;

  constructor(handlers: ToolbarHandlers) {
    this.hint.hidden = true;
    this.utilities.hidden = true;
    this.tabs.setAttribute('aria-label', 'Menú de construcció');
    for (const [id, label] of CATEGORIES) {
      const tab = this.makeButton(CATEGORY_ICONS[id], label, () => {
        this.setCategory(this.category === id ? null : id);
        handlers.category(id);
      });
      tab.dataset.category = id;
      this.tabs.append(tab);
    }
    const separator = element('span', 'game-tools-separator');
    separator.setAttribute('role', 'separator');
    separator.setAttribute('aria-orientation', 'vertical');
    const demolish = this.makeButton('⛏', 'Enderrocar', () => handlers.demolish(), 'demolish');
    demolish.dataset.action = 'demolish';
    this.undoButton = this.makeButton('↶', 'Desfer', () => handlers.undo(), 'undo');
    this.undoButton.dataset.action = 'undo';
    this.tabs.append(separator, demolish, this.undoButton);
    this.setCategory(null);
    this.setUndo(null);
  }

  private makeButton(icon: string, label: string, action: () => void, iconId?: string): HTMLButtonElement {
    const node = button('', 'game-tool-button');
    const glyph = element('span', 'game-tool-icon');
    const drawing = toolIcon(iconId ?? CATEGORY_BY_LABEL.get(label) ?? '');
    if (drawing) glyph.append(drawing); else glyph.textContent = icon;
    glyph.setAttribute('aria-hidden', 'true');
    node.append(glyph, element('span', 'game-tool-label', label));
    node.setAttribute('aria-label', label);
    node.title = label;
    const signal = this.abort.signal;
    node.addEventListener('click', event => {
      if (this.suppressClick && this.held === node) {
        event.preventDefault(); this.suppressClick = false; this.clearHold(); return;
      }
      this.clearHold(); action();
    }, { signal });
    node.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      this.clearHold(); this.suppressClick = false; this.held = node;
      this.origin = { x: event.clientX, y: event.clientY };
      this.timer = setTimeout(() => {
        if (this.held !== node) return;
        this.suppressClick = true;
        const tooltip = element('div', 'game-toolbar-tooltip', node.title);
        tooltip.setAttribute('role', 'tooltip');
        const rect = node.getBoundingClientRect();
        tooltip.style.left = `${Math.max(8, Math.min(window.innerWidth - 160, rect.left))}px`;
        tooltip.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 8)}px`;
        document.body.append(tooltip); this.tooltip = tooltip;
      }, 500);
    }, { signal });
    node.addEventListener('pointermove', event => {
      if (Math.hypot(event.clientX - this.origin.x, event.clientY - this.origin.y) > 10) this.clearHold();
    }, { signal });
    node.addEventListener('pointerup', () => { clearTimeout(this.timer); this.tooltip?.remove(); this.tooltip = null; }, { signal });
    for (const name of ['pointercancel', 'pointerleave', 'blur'] as const) node.addEventListener(name, () => { if (this.held === node) this.clearHold(); }, { signal });
    return node;
  }

  private clearHold(): void {
    clearTimeout(this.timer); this.timer = undefined;
    this.tooltip?.remove(); this.tooltip = null; this.held = null;
  }

  setCategory(category: CatalogCategory | null): void {
    this.category = category;
    for (const node of this.tabs.querySelectorAll<HTMLButtonElement>('[data-category]')) {
      node.setAttribute('aria-pressed', String(node.dataset.category === category));
    }
  }
  setHint(text: string): void { this.hint.textContent = text; this.hint.hidden = !text; }
  hideHint(): void { this.hint.hidden = true; }
  setUndo(label: string | null): void {
    this.undoButton.disabled = !label;
    this.undoButton.title = label ? `Desfer: ${label}` : 'No hi ha res per desfer';
  }
  /** Quality now lives in the menu; retain the facade's stable public method. */
  setQuality(_low: boolean): void {}
  destroy(): void { this.abort.abort(); this.clearHold(); this.tabs.remove(); this.utilities.remove(); this.hint.remove(); }
}
