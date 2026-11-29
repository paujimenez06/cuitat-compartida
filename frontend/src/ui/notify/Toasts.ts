// Accessible, responsive view of the independent priority scheduler.
import { element } from '../common';
import type { NoticeOptions } from '../shared';
import { ToastQueue, TOAST_DURATION_MS, type ToastEntry, type ToastSnapshot } from './ToastQueue';
import './toasts.css';

export class Toasts {
  readonly root = element('div', 'game-toast');
  private readonly queue: ToastQueue;
  private readonly media: MediaQueryList | undefined;
  private readonly nodes = new Map<number, HTMLElement>();
  private readonly offQueue: () => void;
  private readonly resize = (): void => this.queue.setLimit(this.mobile() ? 1 : 2);

  constructor(durationMs = TOAST_DURATION_MS, private readonly onConflict: () => void = () => {}) {
    this.media = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 900px)') : undefined;
    this.queue = new ToastQueue(this.mobile() ? 1 : 2, undefined, durationMs);
    this.root.setAttribute('aria-label', 'Avisos de la ciutat');
    this.offQueue = this.queue.subscribe(state => this.render(state));
    this.media?.addEventListener('change', this.resize);
    // Also supports hosts without matchMedia, including the standalone UI preview.
    window.addEventListener('resize', this.resize);
  }

  push(text: string, options: NoticeOptions = {}): void { this.queue.push(text, options); }
  dismissText(text: string): void { this.queue.dismissText(text); }

  destroy(): void {
    this.offQueue();
    this.queue.destroy();
    this.media?.removeEventListener('change', this.resize);
    window.removeEventListener('resize', this.resize);
    this.nodes.clear();
    this.root.replaceChildren();
    this.root.classList.remove('visible');
    this.root.remove();
  }

  private mobile(): boolean { return this.media?.matches ?? window.innerWidth <= 900; }

  private render({ visible }: ToastSnapshot): void {
    const ids = new Set(visible.map(entry => entry.id));
    for (const [id, node] of this.nodes) if (!ids.has(id)) { node.remove(); this.nodes.delete(id); }
    for (const entry of visible) {
      let node = this.nodes.get(entry.id);
      if (!node) {
        node = element('div', 'game-toast-notice');
        node.dataset.toastId = String(entry.id);
        node.setAttribute('role', 'status');
        const close = element('button', 'game-toast-dismiss');
        close.type = 'button';
        close.append(element('span', 'game-toast-icon'), element('span', 'game-toast-message'), element('span', 'game-toast-count'));
        close.addEventListener('click', () => {
          const current = this.queue.snapshot().visible.find(toast => toast.id === entry.id);
          this.queue.dismiss(entry.id);
          if (current?.priority === 'conflict') this.onConflict();
        });
        node.append(close);
        this.nodes.set(entry.id, node);
        this.root.append(node);
      }
      this.updateNotice(node, entry);
    }
    this.root.classList.toggle('visible', visible.length > 0);
  }

  private updateNotice(node: HTMLElement, entry: ToastEntry): void {
    if (node.dataset.priority === entry.priority && node.dataset.count === String(entry.count)) return;
    node.dataset.priority = entry.priority;
    node.dataset.count = String(entry.count);
    const conflict = entry.priority === 'conflict';
    const warning = entry.priority === 'warning';
    node.setAttribute('aria-live', conflict || warning ? 'assertive' : 'polite');
    node.setAttribute('aria-atomic', 'true');
    const icon = node.querySelector<HTMLElement>('.game-toast-icon')!;
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = conflict ? '⚠ ' : warning ? '⛔ ' : '';
    node.querySelector<HTMLElement>('.game-toast-message')!.textContent = entry.text;
    node.querySelector<HTMLElement>('.game-toast-count')!.textContent = entry.count > 1 ? ` ×${entry.count}` : '';
    node.querySelector('button')!.setAttribute('aria-label',
      `${entry.text}${entry.count > 1 ? ` ×${entry.count}` : ''}. ${conflict ? 'Obrir avisos' : 'Tancar avís'}`);
  }
}
