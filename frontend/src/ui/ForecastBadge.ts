import type { ColectivoDeltas } from '../core/contracts';
import { Component, element } from './common';
import { GROUP_LABELS } from './labels';

export interface ForecastBadgeData {
  byGroup: ColectivoDeltas;
  byProtagonist: Record<string, number>;
  protagonistNames?: Record<string, string>;
  valid?: boolean;
}
export class ForecastBadge extends Component<ForecastBadgeData> {
  protected render(data: ForecastBadgeData): void {
    if (!this.root) return;
    this.root.classList.add('cc-forecast');
    this.root.replaceChildren(element('h2', 'cc-heading', 'Abans de decidir'));
    if (data.valid === false) { this.root.append(element('p', 'cc-note', 'Aquesta acció no es pot fer.')); return; }
    const entries = [
      ...Object.entries(data.byGroup).map(([id, delta]) => ({ name: GROUP_LABELS[id as keyof typeof GROUP_LABELS], delta: delta ?? 0 })),
      ...Object.entries(data.byProtagonist).map(([id, delta]) => ({ name: data.protagonistNames?.[id] ?? id, delta })),
    ].filter(entry => Math.abs(entry.delta) >= 0.25).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    const list = element('ul', 'cc-forecast-list');
    for (const entry of entries) {
      const row = element('li');
      row.append(element('span', '', entry.name), element('strong', entry.delta > 0 ? 'cc-up' : 'cc-down',
        `${entry.delta > 0 ? '▲ +' : '▼ '}${entry.delta.toFixed(1)}`));
      list.append(row);
    }
    this.root.append(entries.length ? list : element('p', 'cc-note', 'Sense canvis de més d’un punt.'));
  }
}
