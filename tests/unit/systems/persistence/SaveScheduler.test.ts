import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { SaveScheduler } from '@/systems/persistence/SaveScheduler';
import { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('SaveScheduler', () => {
  it('coalesces multiple SAVE_REQUESTED into one debounced runAsyncSave', async () => {
    const bus = new EventBus();
    const runAsyncSave = vi.fn().mockResolvedValue(undefined);
    const runSyncSave = vi.fn();
    const scheduler = new SaveScheduler(bus, { runAsyncSave, runSyncSave });
    scheduler.start();

    bus.emit(GameEvent.SAVE_REQUESTED, {});
    bus.emit(GameEvent.SAVE_REQUESTED, {});
    bus.emit(GameEvent.SAVE_REQUESTED, {});

    expect(runAsyncSave).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(runAsyncSave).toHaveBeenCalledTimes(1);

    scheduler.dispose();
  });

  it('flushSync runs runSyncSave with cached build', () => {
    const bus = new EventBus();
    const runAsyncSave = vi.fn().mockResolvedValue(undefined);
    const runSyncSave = vi.fn();
    const scheduler = new SaveScheduler(bus, { runAsyncSave, runSyncSave });
    scheduler.start();

    const cached = { json: '{"saveVersion":1}', builtAt: Date.now() };
    scheduler.setCachedBuild(cached);
    scheduler.flushSync();

    expect(runSyncSave).toHaveBeenCalledWith(cached);
    scheduler.dispose();
  });

  it('dispose clears timers and unsubscribes', () => {
    const bus = new EventBus();
    const runAsyncSave = vi.fn().mockResolvedValue(undefined);
    const runSyncSave = vi.fn();
    const scheduler = new SaveScheduler(bus, { runAsyncSave, runSyncSave });
    scheduler.start();
    scheduler.dispose();

    bus.emit(GameEvent.SAVE_REQUESTED, {});
    vi.advanceTimersByTime(5_000);
    expect(runAsyncSave).not.toHaveBeenCalled();
  });
});
