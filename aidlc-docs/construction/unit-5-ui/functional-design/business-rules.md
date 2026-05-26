# Unit 5 — Business Rules

## Constants

```typescript
export const COMBAT_LOG_CAPACITY = 1000;        // Q2 = C
export const TOOLBAR_HEIGHT = 32;
export const DEATH_MODAL_SAFETY_TIMER_MS = 10_000;
export const PANEL_MIN_VISIBLE_PX = 24;         // for drag clamp
export const BUFF_BAR_TICK_INTERVAL_MS = 1000;  // for time-remaining refresh
```

---

## Rule UI-01: Default Panel Visibility (Q1 = B)

```typescript
export const DEFAULT_PANEL_VISIBILITY: Record<PanelIdValue, boolean> = {
  combat_log: true,
  target_window: true,
  buff_bar: true,
  mini_map: true,
  character_sheet: false,
  inventory: false,
  spell_book: false,
};
```

A panel without a stored `PanelLayoutState` uses its `defaultLayout.isVisible` derived from this map.

---

## Rule UI-02: Default Panel Positions

Each panel declares a `defaultLayout: PanelLayoutState` in its class definition. Stored centrally in `DefaultLayouts.ts`:

```typescript
// Viewport is 1280x720
export const DEFAULT_PANEL_LAYOUTS: Record<PanelIdValue, PanelLayoutState> = {
  target_window:   { x: 16,   y: TOOLBAR_HEIGHT + 16, width: 280, height: 100, isVisible: true,  isMinimized: false },
  buff_bar:        { x: 480,  y: TOOLBAR_HEIGHT + 16, width: 320, height: 60,  isVisible: true,  isMinimized: false },
  combat_log:      { x: 984,  y: TOOLBAR_HEIGHT + 16, width: 280, height: 280, isVisible: true,  isMinimized: false },
  mini_map:        { x: 984,  y: 460,                  width: 280, height: 240, isVisible: true,  isMinimized: false },
  character_sheet: { x: 16,   y: 200,                  width: 360, height: 480, isVisible: false, isMinimized: false },
  inventory:       { x: 400,  y: 200,                  width: 340, height: 420, isVisible: false, isMinimized: false },
  spell_book:      { x: 400,  y: 200,                  width: 420, height: 480, isVisible: false, isMinimized: false },
};
```

---

## Rule UI-03: Combat Log Categorization

Event → category mapping:

| Event | Category | Color (CSS var) |
|---|---|---|
| COMBAT_HIT (attackerId='player') | hits_to_mob | --eq-text-primary |
| COMBAT_HIT (attackerId=mob) | hits_from_mob | --eq-text-error |
| COMBAT_MISS (attackerId='player') | miss_by_you | --eq-text-faded |
| COMBAT_MISS (attackerId=mob) | miss_by_mob | --eq-text-faded |
| SPELL_CAST_STARTED | spell_cast | --eq-text-teal |
| SPELL_CAST_COMPLETED | spell_cast | --eq-text-teal |
| COMBAT_SPELL | spell_hit | --eq-text-teal |
| ITEM_LOOTED | loot | --eq-text-amber |
| XP_GAINED | xp | --eq-text-amber |
| LEVEL_UP, ZONE_CHANGED | system | --eq-text-success |

---

## Rule UI-04: Combat Log Filtering (Q4 = A)

```typescript
function shouldShowMessage(entry: MessageEntry, filters: CombatLogFilterState): boolean {
  switch (entry.category) {
    case 'hits_to_mob': return filters.hitsToMob;
    case 'hits_from_mob': return filters.hitsFromMob;
    case 'miss_by_you': return filters.missByYou;
    case 'miss_by_mob': return filters.missByMob;
    case 'spell_cast': return filters.spellCast;
    case 'spell_hit': return filters.spellHit;
    case 'loot': return filters.loot;
    case 'xp': return filters.xp;
    case 'system': return filters.system;
  }
}
```

The filter state is persisted in `UILayoutState.combatLogFilters` (saved with the rest of the save).

---

## Rule UI-05: Con Color Formula (Q8 = A)

```typescript
function calculateConColor(mobLevel: number, playerLevel: number): ConColor {
  const diff = mobLevel - playerLevel;
  if (diff <= -6) return 'green';
  if (diff <= -2) return 'light_blue';
  if (diff <= 1)  return 'white';
  if (diff <= 4)  return 'yellow';
  return 'red';
}
```

If the mob definition has an explicit `con` override (`MobDefinition.con`), that overrides the level-difference formula (per Unit 1 design — mob designer can mark a yellow mob as red regardless of level).

---

## Rule UI-06: Drag Clamp (Q12 = A)

When a panel is dragged, its position is clamped so the title bar is always at least `PANEL_MIN_VISIBLE_PX` (24px) within the viewport. This guarantees the player can always grab the panel to move it back.

```typescript
function clampPanelPosition(x: number, y: number, width: number): { x: number; y: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return {
    x: Math.max(-width + PANEL_MIN_VISIBLE_PX, Math.min(vw - PANEL_MIN_VISIBLE_PX, x)),
    y: Math.max(0, Math.min(vh - PANEL_MIN_VISIBLE_PX, y)),
  };
}
```

Top edge cannot go above 0 (where toolbar sits). Bottom edge clamps so title bar peeks above the bottom.

---

## Rule UI-07: Per-Panel Min Sizes (Q14 = A)

| Panel | Min Width | Min Height |
|---|---|---|
| character_sheet | 320 | 400 |
| inventory | 280 | 360 |
| spell_book | 380 | 400 |
| combat_log | 240 | 160 |
| buff_bar | 200 | 48 |
| target_window | 240 | 80 |
| mini_map | 200 | 200 |

No max. Each panel declares its min in its class definition.

---

## Rule UI-08: Combat Log Ring Buffer Eviction

The `CombatLogModel` mirrors the Logger ring buffer pattern:

```typescript
class CombatLogModel {
  private buffer: MessageEntry[] = [];
  push(entry: MessageEntry): void {
    this.buffer.push(entry);
    if (this.buffer.length > COMBAT_LOG_CAPACITY) {
      this.buffer.shift();
    }
  }
  getAll(): readonly MessageEntry[] { return [...this.buffer]; }
  clear(): void { this.buffer = []; }
}
```

FIFO — oldest message dropped when capacity reached.

---

## Rule UI-09: Mini-Map Coordinate Mapping

The MiniMap renders a 200×200 canvas (or larger if resized). Mob positions from `MobInstance.position` (Unit 3) are in zone-space (1280×720 viewport coords). Map to mini-map space:

```typescript
function mapToMinimapCoords(zoneX: number, zoneY: number, mapWidth: number, mapHeight: number): { x: number; y: number } {
  return {
    x: (zoneX / 1280) * mapWidth,
    y: (zoneY / 720) * mapHeight,
  };
}
```

Zone exits are rendered as triangles at the edge of the mini-map (one per zone connection). Player position is a centered dot (the player doesn't move in v1.0).

---

## Rule UI-10: Death Modal Replaces Unit 4 Temporary

When `UIManager.initialize()` runs, it subscribes to `SHOW_DEATH_MODAL`. The temporary subscriber in `main.ts` is REMOVED in Unit 5 code generation.

The 10-second safety timer (NFR-U4-RESIL-03) still applies — implemented inside `UIManager.showDeathModal`.

---

## Rule UI-11: Mid-Game Settings Access (Q15 = A)

A "Settings" toolbar button always opens `SettingsOverlay.show(gameManager)` (the same overlay used from MainMenu — no separate implementation).

The `Escape` keydown handler installed by Toolbar also triggers Settings — but ONLY when:
- The game is in GameScene (not MainMenu)
- No other modal is currently open (death modal, character creator, etc.)

```typescript
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !this.isModalOpen() && this.isInGameScene()) {
    e.preventDefault();
    SettingsOverlay.show(this.gameManager);
  }
});
```

---

## Rule UI-12: Panel Re-Render Triggers

Each panel re-renders only when its subscribed events fire (not every frame). The render method is idempotent — called twice with the same state produces the same DOM.

For performance: the body's DOM is wiped and rebuilt on each render (simple, correct). If profiling shows this is slow, future iterations can move to diffing.

---

## Rule UI-13: Action Bar Location (Q13 = A)

The action bar stays in CombatScene as a Phaser GameObject (no change to Unit 4's setup). Unit 5 enhances the existing placeholder:
- 9 spell slot buttons (one per memorized slot)
- Click slot → `combatEngine.castSpell(slotIndex)`
- Cooldown overlay (translucent dimmer + countdown text) per slot

The "IN COMBAT" indicator from Unit 4 is replaced by the action bar (still in CombatScene; no DOM panel needed).

---

## Verification

| Rule | Test |
|---|---|
| UI-01 | After `UIManager.initialize()` with empty layout, `getPanel('combat_log').isVisible` is true; `character_sheet` is false |
| UI-04 | Toggling a filter checkbox hides/shows messages of that category immediately |
| UI-05 | `calculateConColor(15, 1)` returns 'red'; `calculateConColor(1, 15)` returns 'green' |
| UI-06 | Dragging a panel off-screen clamps title bar to within viewport |
| UI-07 | Resizing below min dimensions is prevented |
| UI-08 | Pushing 1001 messages results in exactly 1000 entries |
| UI-09 | Mob at zone (640, 360) maps to mini-map center |
| UI-10 | UIManager.showDeathModal calls combatEngine.pause() |
