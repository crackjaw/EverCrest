import { PanelId, type PanelIdValue, type PanelLayoutState } from '@/data/types';
import { TOOLBAR_HEIGHT } from '../helpers/clamp';

// Default UI layout for a 16:9 game viewport. The HTML overlay covers the
// full browser viewport (which may be wider than the 1280×720 game canvas),
// so right-anchored panels are computed from window.innerWidth at panel-build
// time. This keeps the minimap/combat-log hugging the right edge regardless
// of monitor size instead of floating in the middle on wide screens.

const TOP = TOOLBAR_HEIGHT + 8;
const EDGE_PAD = 16;

function viewportWidth(): number {
  return typeof window !== 'undefined' ? window.innerWidth : 1280;
}

function viewportHeight(): number {
  return typeof window !== 'undefined' ? window.innerHeight : 720;
}

export function getDefaultLayout(id: PanelIdValue): PanelLayoutState {
  const vw = viewportWidth();
  const vh = viewportHeight();
  switch (id) {
    case PanelId.TARGET_WINDOW:
      return { x: EDGE_PAD, y: TOP, width: 300, height: 104, isVisible: true, isMinimized: false };
    case PanelId.BUFF_BAR:
      // Sit immediately left of the minimap so it doesn't cover the centered
      // zone-name text rendered by GameScene.
      return {
        x: Math.max(EDGE_PAD, vw - 312 - EDGE_PAD - 8 - 400),
        y: TOP,
        width: 400,
        height: 64,
        isVisible: true,
        isMinimized: false,
      };
    case PanelId.MINI_MAP:
      return {
        x: Math.max(EDGE_PAD, vw - 312 - EDGE_PAD),
        y: TOP,
        width: 312,
        height: 240,
        isVisible: true,
        isMinimized: false,
      };
    case PanelId.COMBAT_LOG:
      return {
        x: Math.max(EDGE_PAD, vw - 312 - EDGE_PAD),
        y: TOP + 248 + 8,
        width: 312,
        height: Math.max(200, Math.floor(vh * 0.45)),
        isVisible: true,
        isMinimized: false,
      };
    case PanelId.CHARACTER_SHEET:
      return {
        x: Math.max(EDGE_PAD, Math.floor(vw * 0.05)),
        y: 160,
        width: 400,
        height: 500,
        isVisible: false,
        isMinimized: false,
      };
    case PanelId.INVENTORY:
      return {
        x: Math.max(EDGE_PAD, Math.floor((vw - 360) / 2)),
        y: 160,
        width: 360,
        height: 460,
        isVisible: false,
        isMinimized: false,
      };
    case PanelId.SPELL_BOOK:
      return {
        x: Math.max(EDGE_PAD, vw - 400 - Math.floor(vw * 0.05)),
        y: 160,
        width: 400,
        height: 500,
        isVisible: false,
        isMinimized: false,
      };
    case PanelId.PRESTIGE:
      return {
        x: Math.max(EDGE_PAD, Math.floor((vw - 720) / 2)),
        y: 80,
        width: 720,
        height: 560,
        isVisible: false,
        isMinimized: false,
      };
    case PanelId.AUTOMATION:
      return {
        x: Math.max(EDGE_PAD, Math.floor((vw - 460) / 2)),
        y: 100,
        width: 460,
        height: 520,
        isVisible: false,
        isMinimized: false,
      };
  }
}

// Static default snapshot for tests / non-DOM contexts. Production code should
// call getDefaultLayout() to pick up viewport-aware positions.
export const DEFAULT_PANEL_LAYOUTS: Record<PanelIdValue, PanelLayoutState> = {
  [PanelId.TARGET_WINDOW]: { x: 16, y: TOP, width: 300, height: 104, isVisible: true, isMinimized: false },
  [PanelId.BUFF_BAR]: { x: 544, y: TOP, width: 400, height: 64, isVisible: true, isMinimized: false },
  [PanelId.MINI_MAP]: { x: 952, y: TOP, width: 312, height: 240, isVisible: true, isMinimized: false },
  [PanelId.COMBAT_LOG]: { x: 952, y: 296, width: 312, height: 320, isVisible: true, isMinimized: false },
  [PanelId.CHARACTER_SHEET]: { x: 40, y: 160, width: 400, height: 500, isVisible: false, isMinimized: false },
  [PanelId.INVENTORY]: { x: 460, y: 160, width: 360, height: 460, isVisible: false, isMinimized: false },
  [PanelId.SPELL_BOOK]: { x: 840, y: 160, width: 400, height: 500, isVisible: false, isMinimized: false },
  [PanelId.PRESTIGE]: { x: 280, y: 80, width: 720, height: 560, isVisible: false, isMinimized: false },
  [PanelId.AUTOMATION]: { x: 410, y: 100, width: 460, height: 520, isVisible: false, isMinimized: false },
};

export const DEFAULT_PANEL_VISIBILITY: Record<PanelIdValue, boolean> = {
  [PanelId.COMBAT_LOG]: true,
  [PanelId.TARGET_WINDOW]: true,
  [PanelId.BUFF_BAR]: true,
  [PanelId.MINI_MAP]: true,
  [PanelId.CHARACTER_SHEET]: false,
  [PanelId.INVENTORY]: false,
  [PanelId.SPELL_BOOK]: false,
  [PanelId.PRESTIGE]: false,
  [PanelId.AUTOMATION]: false,
};

export const PANEL_MIN_SIZES: Record<PanelIdValue, { width: number; height: number }> = {
  [PanelId.CHARACTER_SHEET]: { width: 320, height: 400 },
  [PanelId.INVENTORY]: { width: 280, height: 360 },
  [PanelId.SPELL_BOOK]: { width: 380, height: 400 },
  [PanelId.COMBAT_LOG]: { width: 240, height: 160 },
  [PanelId.BUFF_BAR]: { width: 200, height: 48 },
  [PanelId.TARGET_WINDOW]: { width: 240, height: 80 },
  [PanelId.MINI_MAP]: { width: 200, height: 200 },
  [PanelId.PRESTIGE]: { width: 600, height: 460 },
  [PanelId.AUTOMATION]: { width: 380, height: 420 },
};

export const PANEL_TITLES: Record<PanelIdValue, string> = {
  [PanelId.CHARACTER_SHEET]: 'Character Sheet',
  [PanelId.INVENTORY]: 'Inventory',
  [PanelId.SPELL_BOOK]: 'Spell Book',
  [PanelId.COMBAT_LOG]: 'Combat Log',
  [PanelId.BUFF_BAR]: 'Buffs',
  [PanelId.TARGET_WINDOW]: 'Target',
  [PanelId.MINI_MAP]: 'Mini-Map',
  [PanelId.PRESTIGE]: 'Prestige',
  [PanelId.AUTOMATION]: 'Automation',
};
