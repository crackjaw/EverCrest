// Minimal Phaser mock for unit tests. Provides just enough surface for
// EventBus, scenes (when their constructors are not invoked), and registry
// access. Heavy graphics paths (WebGL renderer, canvas device probe) are
// avoided by NOT importing the real `phaser` module.

class EventEmitter {
  private listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  on(event: string, fn: (...args: unknown[]) => void): this {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(fn);
    return this;
  }
  once(event: string, fn: (...args: unknown[]) => void): this {
    const wrapped = (...args: unknown[]): void => {
      this.off(event, wrapped);
      fn(...args);
    };
    return this.on(event, wrapped);
  }
  off(event: string, fn: (...args: unknown[]) => void): this {
    this.listeners.get(event)?.delete(fn);
    return this;
  }
  emit(event: string, ...args: unknown[]): boolean {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return false;
    for (const fn of [...set]) fn(...args);
    return true;
  }
  removeAllListeners(event?: string): this {
    if (event) this.listeners.delete(event);
    else this.listeners.clear();
    return this;
  }
  removeListener(event: string, fn: (...args: unknown[]) => void): this {
    return this.off(event, fn);
  }
}

class Scene {
  constructor(public config: unknown) {}
}

const PhaserMock = {
  Events: { EventEmitter },
  Scene,
  AUTO: 0,
  WEBGL: 1,
  CANVAS: 2,
  Scale: { FIT: 0, CENTER_BOTH: 0 },
  Scenes: {
    Events: {
      SHUTDOWN: 'shutdown',
      CREATE: 'create',
      DESTROY: 'destroy',
    },
  },
  Game: class Game {
    registry = new Map<string, unknown>();
    scene = { start: () => {} };
  },
};

export default PhaserMock;
export { EventEmitter, Scene };
