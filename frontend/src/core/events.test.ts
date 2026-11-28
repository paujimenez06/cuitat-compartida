import { describe, expect, it, vi } from 'vitest';
import { EventBus } from './events';
describe('EventBus', () => {
  it('delivers the payload and stops delivery after off', () => {
    const bus = new EventBus();
    const listener = vi.fn();
    bus.on('speedChanged', listener);
    bus.emit('speedChanged', 2);
    expect(listener).toHaveBeenCalledExactlyOnceWith(2);
    bus.off('speedChanged', listener);
    bus.emit('speedChanged', 4);
    expect(listener).toHaveBeenCalledTimes(1);
  });
  it('supports independent subscribers, event names and an unsubscribe function', () => {
    const bus = new EventBus();
    const first = vi.fn();
    const second = vi.fn();
    const other = vi.fn();
    const unsubscribe = bus.on('speedChanged', first);
    bus.on('speedChanged', second);
    bus.on('skipToPeriod', other);
    unsubscribe();
    bus.emit('speedChanged', 0);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledExactlyOnceWith(0);
    expect(other).not.toHaveBeenCalled();
  });
});
