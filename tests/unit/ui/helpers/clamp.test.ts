import { describe, expect, it } from 'vitest';
import {
  PANEL_MIN_VISIBLE_PX,
  TOOLBAR_HEIGHT,
  clampPanelX,
  clampPanelY,
} from '@/ui/helpers/clamp';

describe('clampPanelX', () => {
  it('keeps title bar at least PANEL_MIN_VISIBLE_PX in view from the left', () => {
    expect(clampPanelX(-10_000, 300, 1280)).toBe(-300 + PANEL_MIN_VISIBLE_PX);
  });

  it('keeps title bar at least PANEL_MIN_VISIBLE_PX in view from the right', () => {
    expect(clampPanelX(10_000, 300, 1280)).toBe(1280 - PANEL_MIN_VISIBLE_PX);
  });

  it('passes valid positions through unchanged', () => {
    expect(clampPanelX(100, 300, 1280)).toBe(100);
  });
});

describe('clampPanelY', () => {
  it('clamps below toolbar height at top', () => {
    expect(clampPanelY(-5, 720)).toBe(TOOLBAR_HEIGHT);
  });

  it('keeps title bar visible from bottom', () => {
    expect(clampPanelY(10_000, 720)).toBe(720 - PANEL_MIN_VISIBLE_PX);
  });

  it('passes valid positions through', () => {
    expect(clampPanelY(100, 720)).toBe(100);
  });
});
