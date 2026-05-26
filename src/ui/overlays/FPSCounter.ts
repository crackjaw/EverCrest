import type Phaser from 'phaser';
import type { GameState } from '@/core/GameState';

export class FPSCounter {
  private element: HTMLElement | null = null;
  private intervalId: number | null = null;

  constructor(
    private readonly phaserGame: Phaser.Game,
    private readonly state: GameState,
  ) {}

  setVisible(visible: boolean): void {
    if (visible && !this.element) {
      this.mount();
    } else if (!visible && this.element) {
      this.unmount();
    }
  }

  applySettings(): void {
    this.setVisible(this.state.settings.display.showFPSCounter);
  }

  dispose(): void {
    this.unmount();
  }

  private mount(): void {
    const el = document.createElement('div');
    el.id = 'fps-counter';
    el.className = 'evercrest-fps-counter';
    el.setAttribute('data-testid', 'fps-counter');
    el.textContent = 'FPS: --';
    document.body.appendChild(el);
    this.element = el;

    this.intervalId = window.setInterval(() => {
      if (!this.element) return;
      const fps = Math.round(this.phaserGame.loop.actualFps);
      this.element.textContent = `FPS: ${fps}`;
    }, 500);
  }

  private unmount(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.element) {
      this.element.remove();
      this.element = null;
    }
  }
}
