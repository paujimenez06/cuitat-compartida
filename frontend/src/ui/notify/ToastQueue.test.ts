import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastQueue } from './ToastQueue';

const queues: ToastQueue[] = [];
const make = (limit = 2): ToastQueue => { const queue = new ToastQueue(limit); queues.push(queue); return queue; };
const labels = (queue: ToastQueue, list: 'visible' | 'waiting' = 'visible') => queue.snapshot()[list].map(entry => entry.text);
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(0); });
afterEach(() => { for (const queue of queues.splice(0)) queue.destroy(); vi.useRealTimers(); });

describe('priority queue', () => {
  it('task 037: a "not allowed" warning goes before rewards and information, after conflicts', () => {
    const queue = make(1); queue.push('busy');
    queue.push('info'); queue.push('reward', { priority: 'reward' }); queue.push('no', { priority: 'warning' }); queue.push('conflict', { priority: 'conflict' });
    expect(labels(queue, 'waiting')).toEqual(['conflict', 'no', 'reward', 'info']);
  });
  it('uses two desktop slots and orders waiting notices by priority then FIFO', () => {
    const queue = make(); queue.push('A'); queue.push('B'); queue.push('Info');
    queue.push('Reward', { priority: 'reward' }); queue.push('Conflict', { priority: 'conflict' });
    queue.push('Conflict 2', { priority: 'conflict' });
    expect(labels(queue)).toEqual(['A', 'B']);
    expect(labels(queue, 'waiting')).toEqual(['Conflict', 'Conflict 2', 'Reward', 'Info']);
    vi.advanceTimersByTime(4000); expect(labels(queue)).toEqual(['Conflict', 'Conflict 2']);
    vi.advanceTimersByTime(4000); expect(labels(queue)).toEqual(['Reward', 'Info']);
  });
  it('uses one mobile slot and gives pending notices four seconds after they enter it', () => {
    const queue = make(1); queue.push('First');
    vi.advanceTimersByTime(2000); queue.push('Next');
    vi.advanceTimersByTime(1999); expect(labels(queue)).toEqual(['First']);
    vi.advanceTimersByTime(1); expect(labels(queue)).toEqual(['Next']);
    vi.advanceTimersByTime(3999); expect(labels(queue)).toEqual(['Next']);
    vi.advanceTimersByTime(1); expect(labels(queue)).toEqual([]);
  });
  it.each([1, 2])('keeps a reward visible for four seconds after three info notices, limit %s', limit => {
    const queue = make(limit); queue.push('Mission completed', { priority: 'reward' });
    vi.advanceTimersByTime(1000); queue.push('Bench'); queue.push('Tree'); queue.push('Saved');
    vi.advanceTimersByTime(2999); expect(labels(queue)).toContain('Mission completed');
    expect(queue.snapshot().visible.length).toBeLessThanOrEqual(limit);
    vi.advanceTimersByTime(1); expect(labels(queue)).not.toContain('Mission completed');
  });
  it('does not interrupt an already visible reward, even for a conflict', () => {
    const queue = make(1); queue.push('Reward', { priority: 'reward' });
    vi.advanceTimersByTime(1500); queue.push('Info'); queue.push('Conflict', { priority: 'conflict' });
    expect(labels(queue)).toEqual(['Reward']);
    vi.advanceTimersByTime(2500); expect(labels(queue)).toEqual(['Conflict']);
  });
  it('expires staggered desktop notices independently', () => {
    const queue = make(); queue.push('A');
    vi.advanceTimersByTime(1000); queue.push('B'); queue.push('C');
    vi.advanceTimersByTime(3000); expect(labels(queue)).toEqual(['B', 'C']);
    vi.advanceTimersByTime(1000); expect(labels(queue)).toEqual(['C']);
    vi.advanceTimersByTime(3000); expect(labels(queue)).toEqual([]);
  });
});

describe('deduplication and overflow', () => {
  it('merges visible and pending duplicates without extending the visible deadline', () => {
    const queue = make(1); queue.push('Visible'); queue.push('Pending');
    vi.advanceTimersByTime(3000); queue.push('Visible'); queue.push('Pending');
    expect(queue.snapshot().visible[0].count).toBe(2); expect(queue.snapshot().waiting[0].count).toBe(2);
    vi.advanceTimersByTime(1000);
    expect(queue.snapshot().visible).toEqual([expect.objectContaining({ text: 'Pending', count: 2 })]);
    queue.push('Visible'); expect(queue.snapshot().waiting[0].count).toBe(1);
  });
  it('promotes duplicate priority, never downgrades it, and preserves its FIFO position', () => {
    const queue = make(1); queue.push('First'); queue.push('Duplicate'); queue.push('Reward', { priority: 'reward' });
    queue.push('Duplicate', { priority: 'conflict' }); queue.push('Duplicate');
    expect(queue.snapshot().waiting[0]).toMatchObject({ text: 'Duplicate', priority: 'conflict', count: 3 });
    vi.advanceTimersByTime(4000); expect(labels(queue)).toEqual(['Duplicate']);
  });
  it('drops oldest waiting info first while protecting visible notices and rewards', () => {
    const queue = make(1); queue.push('Visible'); queue.push('Old info');
    queue.push('Reward', { priority: 'reward' }); queue.push('Conflict', { priority: 'conflict' });
    for (let i = 0; i < 5; i++) queue.push(`Info ${i}`);
    expect(queue.snapshot().waiting).toHaveLength(6); expect(labels(queue)).toEqual(['Visible']);
    expect(labels(queue, 'waiting')).toEqual(['Conflict', 'Reward', 'Info 1', 'Info 2', 'Info 3', 'Info 4']);
  });
  it('discards incoming info when all pending entries are important', () => {
    const queue = make(1); queue.push('Visible');
    for (let i = 0; i < 6; i++) queue.push(`Reward ${i}`, { priority: 'reward' });
    queue.push('Info'); expect(queue.snapshot().waiting).toHaveLength(6);
    expect(labels(queue, 'waiting')).not.toContain('Info');
  });
  it('also bounds all-important overflow by discarding the oldest lowest-priority pending entry', () => {
    const queue = make(1); queue.push('Visible');
    for (let i = 0; i < 6; i++) queue.push(`Reward ${i}`, { priority: 'reward' });
    queue.push('Conflict', { priority: 'conflict' }); expect(queue.snapshot().waiting).toHaveLength(6);
    expect(labels(queue, 'waiting')).not.toContain('Reward 0'); expect(labels(queue, 'waiting')[0]).toBe('Conflict');
  });
});

describe('responsive limits and lifecycle', () => {
  it('pauses the extra desktop notice on mobile and preserves its remaining time', () => {
    const queue = make(); queue.push('A'); queue.push('B');
    vi.advanceTimersByTime(1000); queue.setLimit(1);
    expect(labels(queue)).toEqual(['A']); expect(labels(queue, 'waiting')).toEqual(['B']);
    vi.advanceTimersByTime(3000); expect(labels(queue)).toEqual(['B']);
    vi.advanceTimersByTime(2999); expect(labels(queue)).toEqual(['B']);
    vi.advanceTimersByTime(1); expect(labels(queue)).toEqual([]);
  });
  it('fills new desktop slots immediately and keeps the higher-priority visible notice when shrinking', () => {
    const queue = make(1); queue.push('Info'); queue.push('Conflict', { priority: 'conflict' });
    vi.advanceTimersByTime(1000); queue.setLimit(2); expect(labels(queue)).toEqual(['Info', 'Conflict']);
    queue.setLimit(1); expect(labels(queue)).toEqual(['Conflict']); expect(labels(queue, 'waiting')).toEqual(['Info']);
  });
  it('immediately replaces a dismissed notice from the queue', () => {
    const queue = make(1); queue.push('One'); queue.push('Next');
    queue.dismiss(queue.snapshot().visible[0].id); expect(labels(queue)).toEqual(['Next']);
    vi.advanceTimersByTime(4000); expect(labels(queue)).toEqual([]);
  });
  it('copies snapshots, ignores empty notices, and cancels all timers on disposal', () => {
    const queue = make(); const listener = vi.fn(); queue.subscribe(listener);
    queue.push('  '); expect(labels(queue)).toEqual([]); queue.push('Original');
    queue.snapshot().visible[0].text = 'Changed'; expect(labels(queue)).toEqual(['Original']);
    queue.destroy(); const count = listener.mock.calls.length;
    queue.push('Ignored'); vi.advanceTimersByTime(8000);
    expect(labels(queue)).toEqual([]); expect(listener).toHaveBeenCalledTimes(count); expect(vi.getTimerCount()).toBe(0);
  });
});

describe('dismissText', () => {
  it('forgets a waiting or visible notice by its text', () => {
    const queue = make(1);
    queue.push('A'); queue.push('Nou conflicte: Soroll', { priority: 'conflict' }); queue.push('B');
    queue.dismissText('Nou conflicte: Soroll');
    const { visible, waiting } = queue.snapshot();
    expect([...visible, ...waiting].map(entry => entry.text)).not.toContain('Nou conflicte: Soroll');
    queue.dismissText('missing');
    expect(queue.snapshot().visible).toHaveLength(1);
  });
});
