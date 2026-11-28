import type { GameState, MapLayerId, Perspective } from '../../core/contracts';
import type { EventBus } from '../../core/events';
import { element } from '../common';
import { GROUP_LABELS } from '../labels';
import { button, LAYER_NAMES } from '../shared';
import './layer-rail.css';

const ICONS = ['◖', '☼', '◉', '◇', '♿', '⇄', '▧', '€'];
let sequence = 0;

/** Persistent left-hand layer controls. Selection survives collapsing the rail. */
export class LayerRail {
  readonly root = element('aside', 'layer-rail');
  private readonly trigger: HTMLButtonElement;
  private readonly body = element('div', 'layer-rail-body');
  private readonly picker = element('select');
  private readonly choices = new Map<MapLayerId, HTMLButtonElement>();
  private layer: MapLayerId | null = null;
  private perspective: Perspective | null = null;
  private readonly offs: Array<() => void>;
  private peopleSignature = '';

  constructor(bus: EventBus, toggle?: () => void) {
    this.trigger = button('👁', 'layer-rail-toggle', toggle ?? (() => this.toggle()));
    this.trigger.setAttribute('aria-label', 'Capes de la ciutat');
    this.trigger.title = 'Capes de la ciutat · L';
    this.body.id = `layer-rail-${++sequence}`;
    this.trigger.setAttribute('aria-controls', this.body.id);
    this.body.setAttribute('aria-label', 'Capa de la ciutat');
    this.body.append(element('h2', '', 'Capes de la ciutat'));
    const clear = button('Sense capa', 'layer-rail-clear', () => {
      bus.emit('perspectiveSelected', null); bus.emit('layerSelected', null);
    });
    this.body.append(clear);
    Object.entries(LAYER_NAMES).forEach(([key, name], i) => {
      const id = key as MapLayerId;
      const choice = button('', 'layer-rail-choice', () => {
        bus.emit('perspectiveSelected', null); bus.emit('layerSelected', id);
      });
      const icon = element('span', '', ICONS[i]); icon.setAttribute('aria-hidden', 'true');
      choice.append(icon, document.createTextNode(name));
      choice.dataset.layer = id;
      choice.setAttribute('aria-pressed', 'false');
      this.choices.set(id, choice); this.body.append(choice);
    });
    const label = element('label', 'layer-rail-perspective', 'Veure la ciutat com…');
    this.picker.setAttribute('aria-label', 'Veure la ciutat com…');
    this.picker.addEventListener('change', () => {
      const [kind, id] = this.picker.value.split(':');
      bus.emit('layerSelected', null);
      bus.emit('perspectiveSelected', id ? { kind, id } as Perspective : null);
    });
    label.append(this.picker); this.body.append(label);
    this.root.append(this.trigger, this.body);
    this.close();
    this.offs = [
      bus.on('layerSelected', value => { this.layer = value; if (value) this.perspective = null; this.sync(); }),
      bus.on('perspectiveSelected', value => { this.perspective = value; if (value) this.layer = null; this.sync(); }),
    ];
  }
  update(state: GameState): void {
    const signature = state.protagonists.map(p => `${p.id}:${p.name}`).join('|');
    if (signature === this.peopleSignature && this.picker.options.length) return;
    this.peopleSignature = signature;
    const option = (name: string, value: string) => {
      const node = element('option', '', name); node.value = value; return node;
    };
    this.picker.replaceChildren(option('Tria una mirada', ''),
      ...Object.entries(GROUP_LABELS).map(([id, name]) => option(name, `colectivo:${id}`)),
      ...state.protagonists.map(p => option(p.name, `protagonist:${p.id}`)));
    this.sync();
  }
  private sync(): void {
    for (const [id, node] of this.choices) node.setAttribute('aria-pressed', String(id === this.layer));
    this.picker.value = this.perspective ? `${this.perspective.kind}:${this.perspective.id}` : '';
  }
  isOpen(): boolean { return !this.body.hidden; }
  toggle(): void { if (this.isOpen()) this.close(); else this.open(); }
  open(): void { this.body.hidden = false; this.root.classList.add('is-open'); this.root.closest('.game-shell')?.classList.add('layers-open'); this.trigger.setAttribute('aria-expanded', 'true'); }
  close(): void { this.body.hidden = true; this.root.classList.remove('is-open'); this.root.closest('.game-shell')?.classList.remove('layers-open'); this.trigger.setAttribute('aria-expanded', 'false'); }
  destroy(): void { this.close(); this.offs.forEach(off => off()); this.root.remove(); }
}
