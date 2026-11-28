// Task 030 (D5): a short celebration when the city reaches a new milestone. Never blocks (no clicks, ≤ 2 s);
// the reward notice carries the words for screen readers, so this is decorative (aria-hidden).
import { element } from '../common';
import './celebration.css';

export const CELEBRATION_MS = 1900;

const reducedMotion = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Celebration {
  private node: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly container: HTMLElement) {}

  /** Show "🎉 <title>" with a subtitle; with reduced motion nothing is shown (the notice is enough). */
  show(title: string, subtitle: string): void {
    if (reducedMotion()) return;
    this.clear();
    const node = element('div', 'cc-celebration');
    node.setAttribute('aria-hidden', 'true');
    node.append(element('span', 'cc-celebration-icon', '🎉'), element('strong', '', title), element('span', 'cc-celebration-sub', subtitle));
    this.container.append(node);
    this.node = node;
    this.timer = setTimeout(() => this.clear(), CELEBRATION_MS);
  }

  clear(): void { clearTimeout(this.timer); this.node?.remove(); this.node = null; }
}
