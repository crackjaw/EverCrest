import type { Panel } from './panels/Panel';
import { clampPanelX, clampPanelY } from './helpers/clamp';

export class DragController {
  private activePanel: Panel | null = null;
  private offsetX = 0;
  private offsetY = 0;
  private pointerId: number | null = null;

  constructor() {
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  beginDrag(panel: Panel, event: PointerEvent): void {
    if (this.activePanel) return;
    this.activePanel = panel;
    this.pointerId = event.pointerId;
    const rect = panel.root.getBoundingClientRect();
    this.offsetX = event.clientX - rect.left;
    this.offsetY = event.clientY - rect.top;
    try {
      panel.root.setPointerCapture(event.pointerId);
    } catch {
      // ignore — older browsers may not support setPointerCapture on this element
    }
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.activePanel) return;
    if (event.pointerId !== this.pointerId) return;
    const rawX = event.clientX - this.offsetX;
    const rawY = event.clientY - this.offsetY;
    const x = clampPanelX(rawX, this.activePanel.width);
    const y = clampPanelY(rawY);
    this.activePanel.setPositionFast(x, y);
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (!this.activePanel) return;
    if (event.pointerId !== this.pointerId) return;
    const panel = this.activePanel;
    this.activePanel = null;
    this.pointerId = null;
    try {
      panel.root.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    panel.finalizeDrag();
  };

  dispose(): void {
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }
}
