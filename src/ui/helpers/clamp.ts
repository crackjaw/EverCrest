export const PANEL_MIN_VISIBLE_PX = 24;
export const TOOLBAR_HEIGHT = 32;

export function clampPanelX(x: number, panelWidth: number, viewportWidth: number = window.innerWidth): number {
  const minX = -panelWidth + PANEL_MIN_VISIBLE_PX;
  const maxX = viewportWidth - PANEL_MIN_VISIBLE_PX;
  return Math.max(minX, Math.min(maxX, x));
}

export function clampPanelY(y: number, viewportHeight: number = window.innerHeight): number {
  const minY = TOOLBAR_HEIGHT;
  const maxY = viewportHeight - PANEL_MIN_VISIBLE_PX;
  return Math.max(minY, Math.min(maxY, y));
}
