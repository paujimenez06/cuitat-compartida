import type { NeedId, NeedWeights, Protagonist } from '../core/contracts';
import { Component, element, meter, renderContent } from './common';
import { NEED_LABELS } from './labels';

export interface ProtagonistCardData { protagonist: Protagonist; needs: NeedWeights; modifierSources?: Record<string, string> }
export class ProtagonistCard extends Component<ProtagonistCardData> {
  protected render({ protagonist: person, needs, modifierSources }: ProtagonistCardData): void {
    if (!this.root) return;
    const content = [element('h2', 'cc-heading', `${person.name}, ${person.age} anys`), meter('Satisfacció', person.satisfaction)];
    const bars = element('div', 'cc-needs');
    for (const id of Object.keys(NEED_LABELS) as NeedId[]) bars.append(meter(NEED_LABELS[id], needs[id]));
    content.push(bars, element('h3', 'cc-subheading', 'Records i efectes'));
    const list = element('ul', 'cc-memories');
    for (const memory of person.memory.slice(-3).reverse()) {
      const row = element('li');
      row.append(element('span', '', memory.text), element('strong', memory.modifier >= 0 ? 'cc-up' : 'cc-down',
        `${memory.modifier >= 0 ? '+' : ''}${memory.modifier} · ${memory.causeId && modifierSources?.[memory.causeId]
          ? modifierSources[memory.causeId] : memory.causeId?.includes('assembly') ? "per l’assemblea" : 'pel record'}`));
      list.append(row);
    }
    if (!person.memory.length) list.append(element('li', '', 'Encara no hi ha records.'));
    content.push(list, element('p', 'cc-note', `Efecte de la IA: ${person.aiModifier >= 0 ? '+' : ''}${person.aiModifier}. Records i IA: límit conjunt de ±15.`));
    renderContent(this.root, ...content);
  }
}
