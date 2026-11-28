import { aiBadge } from './ai/AiBadge';
import { COLECTIVOS, type ChronicleResponse, type CityIndicators, type ColectivoDeltas, type ColectivoScores,
  type DecisionRecord, type HappinessHistoryEntry } from '../core/contracts';

// Structural boundary: proposed shared review data is documented in CONTRACT_REQUESTS.md.
export interface MandateReviewProps {
  review: { fromDay: number; toDay: number; start: ColectivoScores; end: ColectivoScores; difference: ColectivoScores;
    decisions: Array<{ decision: DecisionRecord; magnitude: number; winners: ColectivoDeltas; losers: ColectivoDeltas }>;
    indicators: CityIndicators; history: HappinessHistoryEntry[] };
  chronicle: ChronicleResponse | null;
  protagonistNames?: Record<string, string>;
  onContinue?: () => void;
}
const GROUPS = ['Joves', 'Gent gran', 'Famílies', 'Comerciants', 'Dones de nit', 'Mobilitat reduïda', 'Nouvinguts', 'Estudiants'];
const COLORS = ['#237959', '#b16e27', '#2a6caa', '#a84f66', '#7358a9', '#43838c', '#8c7530', '#b94c39'];
const INDICATORS: Array<[keyof CityIndicators, string]> = [
  ['coexistence', 'Convivència'], ['perceivedSafety', 'Seguretat percebuda'], ['noise', 'Soroll'], ['cleanliness', 'Neteja'],
  ['mobility', 'Mobilitat'], ['inclusion', 'Inclusió'], ['publicSpaceUse', 'Ús de l’espai públic'], ['activity', 'Activitat'], ['cost', 'Cost'],
];
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
  const node = document.createElement(tag); node.textContent = text; node.className = className; return node;
};
const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>, text = '') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.textContent = text; return node;
};
/** Task 031 (JURAT E3): questions for the classroom or a participatory session. */
export const REFLECTION_QUESTIONS = [
  'Qui ha guanyat amb les teves decisions? I qui hi ha perdut?',
  'Qui no hi era a la taula quan vas decidir? Com ho podries saber?',
  'Què faries diferent si tornessis a començar el mandat?',
];
const bounded = (value: number) => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
const deltaLabel = (value: number) => Math.abs(value) < 1e-8 ? '0'
  : `${value > 0 ? '+' : '−'}${Math.abs(value) < 0.05 ? '<0,1' : Math.abs(value).toLocaleString('ca-ES', { maximumFractionDigits: 1 })}`;
let sequence = 0;

export class MandateReview {
  private root: HTMLElement | null = null;
  private content: HTMLElement | null = null;
  private data: MandateReviewProps | null = null;
  private previousFocus: HTMLElement | null = null;
  private readonly titleId = `mandate-title-${++sequence}`;
  mount(container: HTMLElement): void {
    this.destroy();
    this.previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.root = el('div', '', 'mandate-overlay');
    this.root.setAttribute('role', 'dialog'); this.root.setAttribute('aria-modal', 'true'); this.root.setAttribute('aria-labelledby', this.titleId);
    this.root.tabIndex = -1;
    const style = el('style', `
      .mandate-overlay { position:fixed;inset:0;z-index:1000;background:#f5f4eb;color:#2c453b;pointer-events:auto;font:13px/1.4 system-ui,sans-serif;display:flex;flex-direction:column; }
      .mandate-overlay * { box-sizing:border-box; }
      .mandate-header,.mandate-footer { flex-shrink:0;padding:12px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;background:#fcfbf6;border-bottom:1px solid #dce2d5; }
      .mandate-header h1 { font:500 25px/1.1 Georgia,serif;margin:0;letter-spacing:-.04em; }
      .mandate-header p { margin:3px 0 0;font-size:11px;color:#697d6b; }
      .mandate-scroll { overflow:auto;flex:1;min-height:0;padding:18px 22px;overscroll-behavior:contain; }
      .mandate-grid { max-width:1160px;margin:auto;display:grid;grid-template-columns:minmax(290px,.85fr) minmax(310px,1.15fr);gap:18px;align-items:start; }
      .mandate-card { padding:17px;background:#fffef8;border:1px solid #e0e2d4;border-radius:13px;min-width:0; }
      .mandate-card h2 { font-size:14px;margin:0 0 10px;letter-spacing:-.02em; }
      .mandate-card p { margin:7px 0;color:#657666;font-size:11px; }
      .mandate-radar { display:block;width:100%;max-height:255px; }
      .mandate-decisions { list-style:none;padding:0;margin:0;display:grid;gap:12px; }
      .mandate-decisions li { border-top:1px solid #ececdf;padding-top:8px; }
      .mandate-decisions li:first-child { border:0;padding-top:0; }
      .mandate-decisions strong { font-size:12px;display:block; }
      .mandate-impact { display:inline-block;font-size:10px;margin:5px 7px 0 0; }
      .mandate-impact.up { color:#237959; }.mandate-impact.down { color:#aa4e3b; }
      .mandate-wide { grid-column:1/-1; }
      .mandate-timeline { width:100%;height:auto;display:block;max-height:240px; }
      .mandate-legend { display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;font-size:10px; }
      .mandate-legend span { border-left:3px solid;padding-left:6px; }
      .mandate-voices { display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px; }
      .mandate-voices blockquote { margin:0;padding:0 0 0 12px;border-left:2px solid #d2b283;font-size:12px; }
      .mandate-voices cite { display:block;margin-top:8px;color:#687d6c;font-size:11px;font-style:normal; }
      .mandate-footer { border-top:1px solid #dce2d5;border-bottom:0; }
      .mandate-footer p { margin:0;font-family:Georgia,serif;font-size:16px; }
      .mandate-footer button { background:#345c47;color:#fffdf4;border:0;border-radius:9px;min-height:40px;padding:8px 22px;font-weight:650;cursor:pointer; }
      .mandate-overlay :focus-visible { outline:3px solid #c0843f;outline-offset:3px; }
      .mandate-footer .mandate-actions { display:flex;gap:8px;flex-shrink:0; }
      .mandate-footer button.mandate-print { background:#fffef8;color:#345c47;border:1px solid #345c47; }
      .mandate-questions { margin:0;padding-left:20px;display:grid;gap:8px;font-size:13px;color:#2c453b; }
      .mandate-voices-head { display:flex;align-items:center;gap:8px;margin:0 0 10px; }
      .mandate-voices-head h2 { margin:0; }
      .mandate-print-only { display:none; }
      /* Task 031: printable report (A4, white, no game behind, no buttons). */
      @media print {
        @page { size: A4; margin: 14mm; }
        body * { visibility:hidden !important; }
        .mandate-overlay, .mandate-overlay * { visibility:visible !important; }
        .mandate-overlay { position:absolute;inset:auto;left:0;top:0;width:100%;display:block;background:#fff;color:#111; }
        .mandate-scroll { overflow:visible;padding:0; }
        .mandate-grid { grid-template-columns:1fr 1fr;max-width:none; }
        .mandate-card { break-inside:avoid;background:#fff;border-color:#bbb; }
        .mandate-card p, .mandate-voices cite { color:#333; }
        .mandate-header, .mandate-footer { background:#fff;padding:0 0 8px; }
        .mandate-footer { padding-top:10px; }
        .mandate-actions { display:none !important; }
        .mandate-print-only { display:block;font-size:10px;color:#444;margin-top:12px; }
      }
      @media(max-height:500px) { .mandate-header,.mandate-footer{padding:9px 18px}.mandate-header h1{font-size:22px}.mandate-scroll{padding:12px 18px}.mandate-grid{gap:12px}.mandate-card{padding:12px}.mandate-radar{max-height:200px}.mandate-footer p{font-size:14px} }
      @media(max-width:640px) { .mandate-grid{grid-template-columns:1fr}.mandate-wide{grid-column:1}.mandate-voices{grid-template-columns:1fr}.mandate-legend{grid-template-columns:repeat(2,minmax(0,1fr))}.mandate-footer p{font-size:12px} }
    `);
    this.content = el('div'); this.content.style.cssText = 'display:contents';
    this.root.append(style, this.content);
    this.root.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); this.continue(); }
      if (event.key === 'Tab') {
        event.preventDefault();
        const focusable = Array.from(this.root?.querySelectorAll<HTMLElement>('button,[tabindex="0"]') ?? []);
        const current = focusable.indexOf(document.activeElement as HTMLElement);
        focusable[(current + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length]?.focus();
      }
    });
    container.append(this.root);
    if (this.data) this.render();
    this.root.focus();
  }
  update(data: MandateReviewProps): void { this.data = data; if (this.content) this.render(); }
  destroy(): void {
    this.root?.remove(); this.root = null; this.content = null;
    if (this.previousFocus?.isConnected) this.previousFocus.focus();
    this.previousFocus = null;
  }
  private continue(): void { const callback = this.data?.onContinue; this.destroy(); callback?.(); }
  private render(): void {
    if (!this.data || !this.content) return;
    const { review, chronicle } = this.data;
    const header = el('header', '', 'mandate-header');
    const heading = el('div'), title = el('h1', 'Balanç del mandat'); title.id = this.titleId;
    heading.append(title, el('p', `Del dia ${review.fromDay + 1} al dia ${review.toDay + 1} · Vuit mirades sobre una mateixa ciutat`)); header.append(heading);
    const scroll = el('div', '', 'mandate-scroll'); scroll.tabIndex = 0; scroll.setAttribute('aria-label', 'Contingut del balanç');
    const grid = el('div', '', 'mandate-grid');
    const radar = el('section', '', 'mandate-card'); radar.append(el('h2', 'Com hem compartit la ciutat?'), this.radar(review.indicators), el('p', 'Cada indicador explica una part. Soroll i cost: més alt és pitjor.'));
    const decisions = el('section', '', 'mandate-card'); decisions.append(el('h2', 'Decisions que han deixat empremta'));
    const list = el('ol', '', 'mandate-decisions');
    for (const entry of review.decisions) {
      const row = el('li'); row.append(el('strong', entry.decision.summary));
      for (const [direction, groups] of [['up', entry.winners], ['down', entry.losers]] as const) {
        for (const id of COLECTIVOS) {
          const value = groups[id]; if (value === undefined) continue;
          row.append(el('span', `${direction === 'up' ? '▲' : '▼'} ${GROUPS[COLECTIVOS.indexOf(id)]} ${deltaLabel(value)}`, `mandate-impact ${direction}`));
        }
      }
      if (!Object.keys(entry.winners).length && !Object.keys(entry.losers).length) row.append(el('p', 'Encara no hi ha efectes per col·lectiu registrats.'));
      list.append(row);
    }
    decisions.append(review.decisions.length ? list : el('p', 'Encara no hi ha decisions en aquest període.'));
    const timeline = el('section', '', 'mandate-card mandate-wide');
    timeline.append(el('h2', 'Com ha canviat el benestar de cada col·lectiu?'), this.timeline(review));
    const legend = el('div', '', 'mandate-legend');
    for (let i = 0; i < COLECTIVOS.length; i++) {
      const id = COLECTIVOS[i], change = review.difference[id];
      const label = el('span', `${GROUPS[i]} · ${Math.round(review.start[id])} → ${Math.round(review.end[id])} (${deltaLabel(change)})`);
      label.style.borderColor = COLORS[i]; legend.append(label);
    }
    timeline.append(legend);
    const voices = el('section', '', 'mandate-card mandate-wide');
    const voicesHead = el('div', '', 'mandate-voices-head'); voicesHead.append(el('h2', chronicle?.title ?? 'La crònica dels veïns'));
    const badge = aiBadge(chronicle?.source); if (badge) voicesHead.append(badge);
    voices.append(voicesHead);
    if (!chronicle) voices.append(el('p', 'Els veïns encara estan escrivint…'));
    else {
      const quotes = el('div', '', 'mandate-voices');
      for (const voice of chronicle.voices.slice(0, 3)) {
        const quote = el('blockquote', voice.text); quote.append(el('cite', this.data.protagonistNames?.[voice.protagonistId] ?? voice.protagonistId)); quotes.append(quote);
      }
      voices.append(quotes);
    }
    const questions = el('section', '', 'mandate-card mandate-wide'); questions.append(el('h2', 'Per pensar-hi'));
    const questionList = el('ol', '', 'mandate-questions');
    for (const question of REFLECTION_QUESTIONS) questionList.append(el('li', question));
    questions.append(questionList);
    grid.append(radar, decisions, timeline, voices, questions); scroll.append(grid);
    const footer = el('footer', '', 'mandate-footer'), button = el('button', 'Continuar'); button.type = 'button';
    button.addEventListener('click', () => this.continue());
    const print = el('button', 'Imprimir informe', 'mandate-print'); print.type = 'button';
    print.addEventListener('click', () => window.print());
    const actions = el('div', '', 'mandate-actions'); actions.append(print, button);
    const note = el('p', `Ciutat Compartida · Informe del mandat · ${new Date().toLocaleDateString('ca-ES')} · Sense dades personals: els veïns són inventats i la partida només es guarda en aquest dispositiu.`, 'mandate-print-only');
    footer.append(el('p', 'No hi ha resposta correcta. Conviure és decidir.'), actions);
    scroll.append(note);
    this.content.replaceChildren(header, scroll, footer);
  }
  private radar(indicators: CityIndicators): SVGSVGElement {
    const chart = svg('svg', { viewBox: '0 0 320 245', role: 'img', 'aria-label': 'Radar dels nou indicadors de la ciutat', class: 'mandate-radar' });
    const point = (index: number, radius: number) => ({ x: 160 + Math.cos(index * 2 * Math.PI / 9 - Math.PI / 2) * radius,
      y: 118 + Math.sin(index * 2 * Math.PI / 9 - Math.PI / 2) * radius });
    const points = (radius: number) => INDICATORS.map((_, i) => { const p = point(i, radius); return `${p.x},${p.y}`; }).join(' ');
    for (const level of [0.25, 0.5, 0.75, 1]) chart.append(svg('polygon', { points: points(78 * level), fill: 'none', stroke: '#dce3d6', 'stroke-width': 1 }));
    const values = INDICATORS.map(([id], i) => { const p = point(i, bounded(indicators[id]) * 0.78); return `${p.x},${p.y}`; });
    chart.append(svg('polygon', { points: values.join(' '), fill: '#d4b78155', stroke: '#416853', 'stroke-width': 2 }));
    INDICATORS.forEach(([id, label], i) => {
      const end = point(i, 78), text = point(i, 99);
      chart.append(svg('line', { x1: 160, y1: 118, x2: end.x, y2: end.y, stroke: '#dce3d677' }));
      const node = svg('text', { x: text.x, y: text.y, fill: '#475e4d', 'text-anchor': Math.abs(text.x - 160) < 8 ? 'middle' : text.x > 160 ? 'start' : 'end', 'font-size': 10 }, id === 'publicSpaceUse' ? 'Ús de l’espai' : label);
      if (id === 'publicSpaceUse') node.append(svg('tspan', { x: text.x, dy: 11 }, 'públic'));
      node.append(svg('tspan', { x: text.x, dy: 12, 'font-weight': 700 }, String(Math.round(indicators[id])))); chart.append(node);
    });
    return chart;
  }
  private timeline(review: MandateReviewProps['review']): SVGSVGElement {
    const chart = svg('svg', { viewBox: '0 0 660 190', role: 'img', 'aria-label': 'Evolució de la felicitat per col·lectiu', class: 'mandate-timeline' });
    for (const value of [0, 25, 50, 75, 100]) {
      const y = 160 - value * 1.4;
      chart.append(svg('line', { x1: 33, y1: y, x2: 640, y2: y, stroke: '#e4e7dc' }), svg('text', { x: 25, y: y + 3, 'text-anchor': 'end', 'font-size': 9, fill: '#71816d' }, String(value)));
    }
    for (let i = 0; i < COLECTIVOS.length; i++) {
      const points = review.history.map(entry => ({ x: 33 + 607 * (entry.day - review.fromDay) / Math.max(1, review.toDay - review.fromDay), y: 160 - bounded(entry.happiness.byGroup[COLECTIVOS[i]]) * 1.4 }));
      const line = svg('polyline', { points: points.map(p => `${p.x},${p.y}`).join(' '), fill: 'none', stroke: COLORS[i], 'stroke-width': 2 });
      line.append(svg('title', {}, GROUPS[i])); chart.append(line);
      for (const p of points) chart.append(svg('circle', { cx: p.x, cy: p.y, r: 2.5, fill: COLORS[i] }));
    }
    chart.append(svg('text', { x: 33, y: 180, 'font-size': 10, fill: '#71816d' }, `Dia ${review.fromDay + 1}`),
      svg('text', { x: 640, y: 180, 'text-anchor': 'end', 'font-size': 10, fill: '#71816d' }, `Dia ${review.toDay + 1}`));
    if (!review.history.length) chart.append(svg('text', { x: 330, y: 90, 'text-anchor': 'middle', 'font-size': 12, fill: '#71816d' }, 'Encara no hi ha dades d’evolució.'));
    return chart;
  }
}
