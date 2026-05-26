import { describe, it } from 'vitest';
import fc from 'fast-check';
import {
  PANEL_MIN_VISIBLE_PX,
  TOOLBAR_HEIGHT,
  clampPanelX,
  clampPanelY,
} from '@/ui/helpers/clamp';

describe('Panel clamp — properties', () => {
  it('PBT-03: clampPanelX result always allows title bar to be partially visible', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -10_000, max: 10_000 }),
        fc.integer({ min: 100, max: 2000 }),
        fc.integer({ min: 800, max: 3840 }),
        (x, width, vw) => {
          const clamped = clampPanelX(x, width, vw);
          const rightEdgeOnScreen = clamped + width > 0;
          const leftEdgeOnScreen = clamped < vw;
          return rightEdgeOnScreen && leftEdgeOnScreen;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-03: clampPanelY result is between TOOLBAR_HEIGHT and (vh - PANEL_MIN_VISIBLE_PX)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -10_000, max: 10_000 }),
        fc.integer({ min: 600, max: 2160 }),
        (y, vh) => {
          const clamped = clampPanelY(y, vh);
          return clamped >= TOOLBAR_HEIGHT && clamped <= vh - PANEL_MIN_VISIBLE_PX;
        },
      ),
      { numRuns: 100 },
    );
  });
});
