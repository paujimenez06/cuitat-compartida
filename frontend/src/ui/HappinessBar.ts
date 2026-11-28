import { COLECTIVOS, type ColectivoScores, type HappinessSnapshot } from '../core/contracts';
import { Component, element, meter, renderContent } from './common';
import { GROUP_LABELS } from './labels';

export interface HappinessBarData { happiness: HappinessSnapshot; gameSeconds: number }
let sequence = 0;
export class HappinessBar extends Component<HappinessBarData> {
  constructor(private readonly onToggle?: (open: boolean) => void) { super(); }
  private history: Array<{ time: number; groups: ColectivoScores }> = [];
  private open = false;
  private readonly panelId = `cc-happiness-${++sequence}`;
  protected render(data: HappinessBarData): void {
    if (!this.root) return;
    if (data.gameSeconds < (this.history.at(-1)?.time ?? 0)) this.history = [];
    const last = this.history.at(-1);
    if (last?.time === data.gameSeconds) last.groups = { ...data.happiness.byGroup };
    else this.history.push({ time: data.gameSeconds, groups: { ...data.happiness.byGroup } });
    while (this.history.length > 1 && this.history[1].time <= data.gameSeconds - 10) this.history.shift();
    let button = this.root.querySelector<HTMLButtonElement>('button');
    let panel = this.root.querySelector<HTMLElement>('.cc-breakdown');
    if (!button || !panel) {
      this.root.classList.add('cc-happiness');
      button = element('button', 'cc-happiness-toggle');
      button.type = 'button'; button.setAttribute('aria-controls', this.panelId);
      panel = element('div', 'cc-breakdown'); panel.id = this.panelId;
      button.addEventListener('click', () => {
        this.setExpanded(!this.open);
      });
      this.root.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !this.open) return;
        this.setExpanded(false); button!.focus();
      });
      this.root.append(button, panel);
    }
    button.setAttribute('aria-expanded', String(this.open));
    button.setAttribute('aria-label', `Felicitat general ${Math.round(data.happiness.general)}. Desglossament per col·lectiu`);
    renderContent(button, meter('Felicitat', data.happiness.general), element('span', 'cc-chevron', this.open ? '▴' : '▾'));
    panel.hidden = !this.open;
    const content: HTMLElement[] = [element('h2', 'cc-heading', 'Com viu la ciutat cada col·lectiu?')];
    const baseline = this.history[0]?.groups ?? data.happiness.byGroup;
    for (const id of COLECTIVOS) {
      const delta = data.happiness.byGroup[id] - baseline[id];
      const arrow = delta > 0.2 ? '▲' : delta < -0.2 ? '▼' : '—';
      const row = meter(GROUP_LABELS[id], data.happiness.byGroup[id]);
      const trend = element('span', `cc-trend ${delta > 0.2 ? 'cc-up' : delta < -0.2 ? 'cc-down' : ''}`, arrow);
      trend.setAttribute('aria-label', delta > 0.2 ? 'Puja' : delta < -0.2 ? 'Baixa' : 'Estable');
      row.querySelector('.cc-meter-label')!.append(trend); content.push(row);
    }
    content.push(element('p', 'cc-note', 'Tendència dels darrers 10 s de joc'));
    renderContent(panel, ...content);
  }
  setExpanded(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    const button = this.root?.querySelector('button');
    button?.setAttribute('aria-expanded', String(open));
    const panel = this.root?.querySelector<HTMLElement>('.cc-breakdown');
    if (panel) panel.hidden = !open;
    const chevron = this.root?.querySelector('.cc-chevron');
    if (chevron) chevron.textContent = open ? '▴' : '▾';
    this.onToggle?.(open);
  }
  override destroy(): void {
    const wasOpen = this.open;
    super.destroy(); this.history = []; this.open = false;
    if (wasOpen) this.onToggle?.(false);
  }
}
