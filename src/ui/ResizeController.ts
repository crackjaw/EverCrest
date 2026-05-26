import type { Panel } from './panels/Panel';

export class ResizeController {
  private activePanel: Panel | null = null;
  private startX = 0;
  private startY = 0;
  private startW = 0;
  private startH = 0;
  private pointerId: number | null = null;

  constructor() {
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  beginResize(panel: Panel, event: PointerEvent): void {
    if (this.activePanel) return;
    this.activePanel = panel;
    this.pointerId = event.pointerId;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startW = panel.width;
    this.startH = panel.height;
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.activePanel) return;
    if (event.pointerId !== this.pointerId) return;
    const w = Math.max(this.activePanel.minWidth, this.startW + (event.clientX - this.startX));
    const h = Math.max(this.activePanel.minHeight, this.startH + (event.clientY - this.startY));
    this.activePanel.setSizeFast(w, h);
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (!this.activePanel) return;
    if (event.pointerId !== this.pointerId) return;
    const panel = this.activePanel;
    this.activePanel = null;
    this.pointerId = null;
    panel.finalizeResize();
  };

  dispose(): void {
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }
}
