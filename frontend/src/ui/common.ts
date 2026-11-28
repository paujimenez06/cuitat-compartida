import './components.css';

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
export const bounded = (value: number): number => Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
export function meter(label: string, value: number, inverted = false): HTMLElement {
  const safe = bounded(value);
  const row = element('div', 'cc-meter');
  const heading = element('div', 'cc-meter-label');
  heading.append(element('span', '', label), element('strong', '', `${Math.round(safe)}`));
  const track = element('div', 'cc-track');
  track.setAttribute('role', 'meter');
  track.setAttribute('aria-label', label);
  track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-valuenow', String(Math.round(safe)));
  const fill = element('span', 'cc-fill');
  fill.style.width = `${safe}%`;
  fill.style.backgroundColor = `hsl(${(inverted ? 100 - safe : safe) * 1.2} 52% 43%)`;
  track.append(fill); row.append(heading, track);
  return row;
}

/** Preserve meter nodes between updates so CSS width transitions can interpolate. */
export function renderContent(container: HTMLElement, ...nodes: HTMLElement[]): void {
  const existing = new Map(Array.from(container.querySelectorAll<HTMLElement>('.cc-meter')).map(row =>
    [row.querySelector('[role=meter]')?.getAttribute('aria-label'), row]));
  function reuse(row: HTMLElement): HTMLElement {
    const track = row.querySelector<HTMLElement>('[role=meter]')!;
    const previous = existing.get(track.getAttribute('aria-label'));
    if (!previous) return row;
    const oldTrack = previous.querySelector<HTMLElement>('[role=meter]')!;
    oldTrack.setAttribute('aria-valuenow', track.getAttribute('aria-valuenow')!);
    previous.querySelector('.cc-meter-label')!.replaceChildren(...row.querySelector('.cc-meter-label')!.childNodes);
    previous.querySelector<HTMLElement>('.cc-fill')!.style.cssText = row.querySelector<HTMLElement>('.cc-fill')!.style.cssText;
    return previous;
  }
  const next = nodes.map(node => {
    if (node.classList.contains('cc-meter')) return reuse(node);
    for (const row of node.querySelectorAll<HTMLElement>('.cc-meter')) row.replaceWith(reuse(row));
    return node;
  });
  container.replaceChildren(...next);
}
export abstract class Component<T> {
  protected root: HTMLElement | null = null;
  protected data: T | null = null;
  mount(container: HTMLElement): void {
    this.destroy();
    this.root = element('section', 'cc-component');
    container.append(this.root);
    if (this.data) this.render(this.data);
  }
  update(data: T): void { this.data = data; if (this.root) this.render(data); }
  destroy(): void { this.root?.remove(); this.root = null; }
  protected abstract render(data: T): void;
}
