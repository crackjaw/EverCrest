# Unit 5 — Domain Entities

## UILayoutState (replaces placeholder in GameState)

```typescript
export interface UILayoutState {
  panels: Record<string, PanelLayoutState>;   // panelId → layout
  combatLogFilters: CombatLogFilterState;
  selectedInventoryContainerIndex: number | null;  // for two-section inventory view
}

export interface PanelLayoutState {
  x: number;
  y: number;
  width: number;
  height: number;
  isVisible: boolean;
  isMinimized: boolean;
}

export interface CombatLogFilterState {
  hitsToMob: boolean;
  hitsFromMob: boolean;
  missByYou: boolean;
  missByMob: boolean;
  spellCast: boolean;
  spellHit: boolean;
  loot: boolean;
  xp: boolean;
  system: boolean;
}

export interface SerializedUILayoutState {
  panels: Record<string, PanelLayoutState>;
  combatLogFilters: CombatLogFilterState;
  selectedInventoryContainerIndex: number | null;
}

export function emptyUILayoutState(): UILayoutState {
  return {
    panels: {},
    combatLogFilters: defaultCombatLogFilters(),
    selectedInventoryContainerIndex: null,
  };
}

export function defaultCombatLogFilters(): CombatLogFilterState {
  return {
    hitsToMob: true,
    hitsFromMob: true,
    missByYou: true,
    missByMob: true,
    spellCast: true,
    spellHit: true,
    loot: true,
    xp: true,
    system: true,
  };
}
```

### Invariants
- `selectedInventoryContainerIndex` ∈ `[0, 7]` or `null`
- All `panels[id].x/y/width/height` are non-negative integers
- A panel that is `isMinimized: true` ignores `height` for rendering; only the title bar is shown

---

## MessageEntry (Combat Log)

```typescript
export type CombatLogCategory =
  | 'hits_to_mob'
  | 'hits_from_mob'
  | 'miss_by_you'
  | 'miss_by_mob'
  | 'spell_cast'
  | 'spell_hit'
  | 'loot'
  | 'xp'
  | 'system';

export interface MessageEntry {
  id: string;             // monotonic counter — used for React-style keying in DOM rendering
  timestamp: number;      // epoch ms
  category: CombatLogCategory;
  text: string;
}
```

The Combat Log maintains a FIFO ring buffer of **1000 messages** (Q2 = C) per `CombatLogModel.ts`.

---

## Panel IDs

```typescript
export const PanelId = {
  CHARACTER_SHEET: 'character_sheet',
  INVENTORY: 'inventory',
  SPELL_BOOK: 'spell_book',
  COMBAT_LOG: 'combat_log',
  BUFF_BAR: 'buff_bar',
  TARGET_WINDOW: 'target_window',
  MINI_MAP: 'mini_map',
} as const;

export type PanelIdValue = (typeof PanelId)[keyof typeof PanelId];

export const ALL_PANEL_IDS: readonly PanelIdValue[] = Object.values(PanelId);
```

---

## ConColor Resolution

```typescript
import type { ConColor } from '@/data/types';

export function calculateConColor(mobLevel: number, playerLevel: number): ConColor {
  const diff = mobLevel - playerLevel;
  if (diff <= -6) return 'green';
  if (diff <= -2) return 'light_blue';
  if (diff <= 1)  return 'white';
  if (diff <= 4)  return 'yellow';
  return 'red';
}

export const CON_COLOR_CSS: Record<ConColor, string> = {
  green: '#65d44a',
  light_blue: '#5ec4f0',
  blue: '#3a7af0',
  white: '#e8e8e8',
  yellow: '#e0c43c',
  red: '#d44a17',
};
```

---

## Toolbar Items (Q1 = B + Q15 = A)

The toolbar is a new top-of-screen DOM strip that contains buttons to open/close each panel + a Settings button. It exists outside the Panel framework (always visible, fixed position).

```typescript
export interface ToolbarButton {
  id: string;
  label: string;        // single emoji or short text
  panelId?: PanelIdValue;   // if set, button toggles that panel
  isSettings?: boolean;     // opens the SettingsOverlay (mid-game; Q15)
}

export const TOOLBAR_BUTTONS: ToolbarButton[] = [
  { id: 'tb_char',   label: 'Char',   panelId: 'character_sheet' },
  { id: 'tb_inv',    label: 'Inv',    panelId: 'inventory' },
  { id: 'tb_spell',  label: 'Spells', panelId: 'spell_book' },
  { id: 'tb_log',    label: 'Log',    panelId: 'combat_log' },
  { id: 'tb_map',    label: 'Map',    panelId: 'mini_map' },
  { id: 'tb_buff',   label: 'Buffs',  panelId: 'buff_bar' },
  { id: 'tb_target', label: 'Target', panelId: 'target_window' },
  { id: 'tb_settings', label: 'Settings', isSettings: true },
];
```

The toolbar also catches the `Escape` key to open Settings (mid-game).

---

## Updated SaveData (SerializedGameState.uiLayout)

```typescript
// src/data/types/SaveData.ts (refinement):
export interface SerializedGameState {
  // ...existing fields...
  uiLayout: SerializedUILayoutState;       // ← was Record<string, unknown>
}
```

---

## Panel Lifecycle Hooks (Pattern from earlier units)

Each Panel subclass implements:

```typescript
abstract class Panel {
  abstract id: PanelIdValue;
  abstract title: string;
  abstract defaultLayout: PanelLayoutState;

  abstract render(): void;          // re-renders content from GameState
  protected setupSubscriptions(): void;     // subscribes to relevant GameEvents
  protected onDispose(): void;       // unsubscribes
}
```

The base class implements the drag/resize/minimize/close machinery. Subclasses focus on render + subscriptions.
