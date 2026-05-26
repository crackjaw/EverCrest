import Phaser from 'phaser';
import type { GameEvent, GameEventMap } from './GameEvents';

export type EventHandler<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;
export type Unsubscribe = () => void;

export class EventBus {
  private readonly emitter = new Phaser.Events.EventEmitter();

  on<K extends keyof GameEventMap>(event: K, handler: EventHandler<K>): Unsubscribe {
    this.emitter.on(event as string, handler);
    return () => this.emitter.off(event as string, handler);
  }

  once<K extends keyof GameEventMap>(event: K, handler: EventHandler<K>): Unsubscribe {
    this.emitter.once(event as string, handler);
    return () => this.emitter.off(event as string, handler);
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    this.emitter.emit(event as string, payload);
  }

  off<K extends keyof GameEventMap>(event: K, handler: EventHandler<K>): void {
    this.emitter.off(event as string, handler);
  }

  removeAllListeners(event?: GameEvent): void {
    if (event !== undefined) {
      this.emitter.removeAllListeners(event as string);
    } else {
      this.emitter.removeAllListeners();
    }
  }
}
