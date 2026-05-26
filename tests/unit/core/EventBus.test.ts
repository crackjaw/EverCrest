import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '@/core/EventBus';
import { ServiceBase } from '@/core/ServiceBase';
import { GameEvent } from '@/core/GameEvents';

describe('EventBus', () => {
  it('emits to subscribed handlers', () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.on(GameEvent.LEVEL_UP, handler);
    bus.emit(GameEvent.LEVEL_UP, { oldLevel: 1, newLevel: 2 });
    expect(handler).toHaveBeenCalledWith({ oldLevel: 1, newLevel: 2 });
  });

  it('unsubscribes via returned callback', () => {
    const bus = new EventBus();
    const handler = vi.fn();
    const unsub = bus.on(GameEvent.LEVEL_UP, handler);
    unsub();
    bus.emit(GameEvent.LEVEL_UP, { oldLevel: 1, newLevel: 2 });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe('ServiceBase', () => {
  class TestService extends ServiceBase {
    public received = 0;
    constructor(bus: EventBus) {
      super(bus);
      this.subscribe(GameEvent.LEVEL_UP, () => (this.received += 1));
    }
  }

  it('unsubscribes all events on dispose', () => {
    const bus = new EventBus();
    const svc = new TestService(bus);
    bus.emit(GameEvent.LEVEL_UP, { oldLevel: 1, newLevel: 2 });
    expect(svc.received).toBe(1);
    svc.dispose();
    bus.emit(GameEvent.LEVEL_UP, { oldLevel: 2, newLevel: 3 });
    expect(svc.received).toBe(1);
  });
});
