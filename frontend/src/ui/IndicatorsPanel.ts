import type { CityIndicators, IndicatorId } from '../core/contracts';
import { Component, element, meter, renderContent } from './common';
import { INDICATOR_LABELS } from './labels';

export class IndicatorsPanel extends Component<CityIndicators> {
  protected render(data: CityIndicators): void {
    if (!this.root) return;
    const content: HTMLElement[] = [element('h2', 'cc-heading', 'La ciutat, en nou mirades')];
    for (const id of Object.keys(INDICATOR_LABELS) as IndicatorId[]) {
      content.push(meter(INDICATOR_LABELS[id], data[id], id === 'noise' || id === 'cost'));
    }
    content.push(element('p', 'cc-note', 'Soroll i cost: menys és millor.'));
    renderContent(this.root, ...content);
  }
}
