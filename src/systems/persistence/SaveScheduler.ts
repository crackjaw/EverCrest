import { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import {
  SAVE_DEBOUNCE_MS,
  SAVE_PERIODIC_INTERVAL_MS,
} from '@/data/constants/SaveConstants';
import type { Unsubscribe } from '@/core/EventBus';

export interface CachedBuild {
  json: string;
  builtAt: number;
}

export interface SchedulerCallbacks {
  runAsyncSave: () => Promise<void>;
  runSyncSave: (cached: CachedBuild | null) => void;
}

/**
 * Coalesces SAVE_REQUESTED into a single debounced async save.
 * Periodic interval flushes any pending debounce every 30 s.
 * flushSync (used on beforeunload) reuses the most recently cached build.
 */
export class SaveScheduler {
  private debounceTimer: number | null = null;
  private periodicTimer: number | null = null;
  private unsubscribeFromBus: Unsubscribe | null = null;
  private boundBeforeUnload: (() => void) | null = null;
  private cachedBuild: CachedBuild | null = null;
  private running = false;

  constructor(
    private readonly eventBus: EventBus,
    private readonly callbacks: SchedulerCallbacks,
  ) {}

  start(): void {
    if (this.periodicTimer != null) return;
    this.periodicTimer = window.setInterval(() => this.flushIfPending(), SAVE_PERIODIC_INTERVAL_MS);
    this.unsubscribeFromBus = this.eventBus.on(GameEvent.SAVE_REQUESTED, () => this.requestSave());

    this.boundBeforeUnload = () => this.flushSync();
    window.addEventListener('beforeunload', this.boundBeforeUnload);
  }

  requestSave(): void {
    if (this.debounceTimer != null) {
      window.clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = window.setTimeout(() => this.runDebouncedSave(), SAVE_DEBOUNCE_MS);
  }

  flushSync(): void {
    if (this.debounceTimer != null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.callbacks.runSyncSave(this.cachedBuild);
  }

  setCachedBuild(cached: CachedBuild): void {
    this.cachedBuild = cached;
  }

  private async runDebouncedSave(): Promise<void> {
    this.debounceTimer = null;
    if (this.running) return;
    this.running = true;
    try {
      await this.callbacks.runAsyncSave();
    } finally {
      this.running = false;
    }
  }

  private flushIfPending(): void {
    if (this.debounceTimer != null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
      void this.runDebouncedSave();
    }
  }

  dispose(): void {
    if (this.debounceTimer != null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.periodicTimer != null) {
      window.clearInterval(this.periodicTimer);
      this.periodicTimer = null;
    }
    this.unsubscribeFromBus?.();
    this.unsubscribeFromBus = null;
    if (this.boundBeforeUnload) {
      window.removeEventListener('beforeunload', this.boundBeforeUnload);
      this.boundBeforeUnload = null;
    }
    this.cachedBuild = null;
  }
}
