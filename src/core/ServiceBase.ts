import type { EventBus, EventHandler, Unsubscribe } from './EventBus';
import type { GameEventMap } from './GameEvents';

export interface IDisposable {
  dispose(): void;
}

export abstract class ServiceBase implements IDisposable {
  protected readonly unsubs: Unsubscribe[] = [];

  protected constructor(protected readonly eventBus: EventBus) {}

  protected subscribe<K extends keyof GameEventMap>(
    event: K,
    handler: EventHandler<K>,
  ): void {
    this.unsubs.push(this.eventBus.on(event, handler));
  }

  dispose(): void {
    for (const unsub of this.unsubs) {
      unsub();
    }
    this.unsubs.length = 0;
    this.onDispose?.();
  }

  protected onDispose?(): void;
}
