// DOM-independent scheduler: visibility time starts only when a notice enters a slot.
import type { NoticeOptions, NoticePriority } from '../shared';

const RANK: Record<NoticePriority, number> = { conflict: 3, warning: 2, reward: 1, info: 0 };
export const TOAST_DURATION_MS = 4000;
export const MAX_WAITING_TOASTS = 6;

export interface ToastEntry {
  id: number;
  text: string;
  priority: NoticePriority;
  count: number;
}
interface ScheduledToast extends ToastEntry {
  remaining: number;
  expiresAt: number | null;
}
export interface ToastSnapshot { visible: readonly ToastEntry[]; waiting: readonly ToastEntry[] }
export interface ToastClock {
  now(): number;
  schedule(callback: () => void, delay: number): ReturnType<typeof setTimeout>;
  cancel(timer: ReturnType<typeof setTimeout>): void;
}
const realClock: ToastClock = {
  now: () => Date.now(),
  schedule: (callback, delay) => setTimeout(callback, delay),
  cancel: timer => clearTimeout(timer),
};
const ordered = (a: ToastEntry, b: ToastEntry): number => RANK[b.priority] - RANK[a.priority] || a.id - b.id;
const copy = ({ id, text, priority, count }: ToastEntry): ToastEntry => ({ id, text, priority, count });

export class ToastQueue {
  private visible: ScheduledToast[] = [];
  private waiting: ScheduledToast[] = [];
  private sequence = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;
  private readonly listeners = new Set<(state: ToastSnapshot) => void>();

  constructor(private limit = 2, private readonly clock = realClock,
    private readonly durationMs = TOAST_DURATION_MS) {
    if (limit !== 1 && limit !== 2) throw new RangeError('Toast limit must be one or two');
    if (!Number.isFinite(durationMs) || durationMs <= 0) throw new RangeError('Invalid toast duration');
  }

  snapshot(): ToastSnapshot {
    return { visible: this.visible.map(copy), waiting: this.waiting.map(copy) };
  }

  subscribe(listener: (state: ToastSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  push(text: string, { priority = 'info' }: NoticeOptions = {}): void {
    if (this.destroyed || !text.trim()) return;
    this.expire();
    const duplicate = [...this.visible, ...this.waiting].find(entry => entry.text === text);
    if (duplicate) {
      duplicate.count++;
      // Repeating an important notice must never downgrade it or restart its timer.
      if (RANK[priority] > RANK[duplicate.priority]) duplicate.priority = priority;
    } else {
      this.waiting.push({ id: ++this.sequence, text, priority, count: 1,
        remaining: this.durationMs, expiresAt: null });
    }
    this.fillSlots();
    this.trimWaiting();
    this.publish();
  }

  /** Forget a notice that no longer holds (e.g. its conflict was resolved), visible or waiting. */
  dismissText(text: string): void {
    const entry = [...this.visible, ...this.waiting].find(candidate => candidate.text === text);
    if (entry) this.dismiss(entry.id);
  }

  dismiss(id: number): void {
    if (this.destroyed) return;
    this.expire();
    this.visible = this.visible.filter(entry => entry.id !== id);
    this.waiting = this.waiting.filter(entry => entry.id !== id);
    this.fillSlots();
    this.publish();
  }

  setLimit(limit: 1 | 2): void {
    if (this.destroyed || limit === this.limit) return;
    this.expire();
    this.limit = limit;
    if (this.visible.length > limit) {
      // Shrinking to mobile pauses the extra notice instead of spending its unread time.
      this.visible.sort(ordered);
      for (const entry of this.visible.splice(limit)) {
        entry.remaining = Math.max(0, entry.expiresAt! - this.clock.now());
        entry.expiresAt = null;
        this.waiting.push(entry);
      }
    }
    this.fillSlots();
    this.trimWaiting();
    this.publish();
  }

  destroy(): void {
    this.destroyed = true;
    if (this.timer !== undefined) this.clock.cancel(this.timer);
    this.timer = undefined;
    this.visible = [];
    this.waiting = [];
    this.listeners.clear();
  }

  private expire(): void {
    const now = this.clock.now();
    this.visible = this.visible.filter(entry => entry.expiresAt! > now);
  }

  private fillSlots(): void {
    this.waiting.sort(ordered);
    while (this.visible.length < this.limit && this.waiting.length) {
      const next = this.waiting.shift()!;
      next.expiresAt = this.clock.now() + next.remaining;
      this.visible.push(next);
    }
  }

  private trimWaiting(): void {
    while (this.waiting.length > MAX_WAITING_TOASTS) {
      // Oldest info first. If all pending notices are important, evict the oldest
      // lowest-priority pending entry, never a currently visible notice.
      const lowest = Math.min(...this.waiting.map(entry => RANK[entry.priority]));
      const oldest = this.waiting.filter(entry => RANK[entry.priority] === lowest)
        .sort((a, b) => a.id - b.id)[0];
      this.waiting = this.waiting.filter(entry => entry.id !== oldest.id);
    }
  }

  private publish(): void {
    if (this.timer !== undefined) this.clock.cancel(this.timer);
    this.timer = undefined;
    if (this.visible.length) {
      const next = Math.min(...this.visible.map(entry => entry.expiresAt!));
      this.timer = this.clock.schedule(() => {
        this.timer = undefined;
        this.expire();
        this.fillSlots();
        this.publish();
      }, Math.max(0, next - this.clock.now()));
    }
    const state = this.snapshot();
    for (const listener of this.listeners) listener(state);
  }
}
