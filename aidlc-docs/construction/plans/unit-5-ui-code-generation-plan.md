# Unit 5 (UI System) — Code Generation Plan

## Plan Overview

This is the **single source of truth** for Unit 5 code generation. Steps execute sequentially.

**Workspace root**: `/Users/andrewwinder/Documents/projects/EverCrest/`
**Infrastructure Design**: SKIPPED (inherits Unit 1)

---

## Unit Context

### Stories / Requirements Covered
- FR-03 EQ-style UI overlay (text panels over Phaser canvas)
- FR-10 All 7 panels + draggable/resizable/closeable/minimizable windows
- NFR-06 Accessibility (WCAG 2.1 AA)

### Dependencies
- All previous units (1-4)

### Acceptance Criteria
- Toolbar visible after entering game; clicking any button toggles its panel
- Drag/resize panels at 60 FPS
- Combat log shows last 200 messages with filter checkboxes
- Death modal pauses combat and offers Respawn
- Settings accessible mid-game via toolbar button OR Escape
- `npm run build` and `npm run test` and `npm run test:e2e` pass

---

## Generation Steps

### Step 1: Add Dev Dependencies
- [x] Update `package.json` (+ `@playwright/test`, `@testing-library/dom`; + `test:e2e` script)

### Step 2: Playwright Config
- [x] Create `playwright.config.ts`

### Step 3: Vitest Config Update
- [x] Update `vitest.config.ts` (remove `src/ui/**` from coverage exclude)

### Step 4: Domain Types
- [x] Create `src/data/types/UILayoutState.ts` (UILayoutState, PanelLayoutState, CombatLogFilterState, MessageEntry, PanelId, TOOLBAR_BUTTONS)
- [x] Update `src/data/types/SaveData.ts` (`uiLayout: SerializedUILayoutState`)
- [x] Update `src/data/types/index.ts` (barrel)

### Step 5: Helper Functions
- [x] Create `src/ui/helpers/clamp.ts` (clampPanelX, clampPanelY per UI-06)
- [x] Create `src/ui/helpers/conColor.ts` (calculateConColor + CON_COLOR_CSS)
- [x] Create `src/ui/helpers/mapToMinimapCoords.ts`

### Step 6: Default Layouts
- [x] Create `src/ui/panels/DefaultLayouts.ts` (DEFAULT_PANEL_LAYOUTS + DEFAULT_PANEL_VISIBILITY + per-panel min sizes)

### Step 7: CombatLogModel
- [x] Create `src/ui/panels/CombatLogModel.ts`

### Step 8: Panel Base Class
- [x] Create `src/ui/panels/Panel.ts` (template method base)

### Step 9: DragController + ResizeController
- [x] Create `src/ui/DragController.ts`
- [x] Create `src/ui/ResizeController.ts`

### Step 10: TooltipManager
- [x] Create `src/ui/TooltipManager.ts`

### Step 11: Toolbar
- [x] Create `src/ui/Toolbar.ts`

### Step 12: DeathModal
- [x] Create `src/ui/overlays/DeathModal.ts`

### Step 13: Panel Subclasses (Part A — simpler panels)
- [x] Create `src/ui/panels/BuffBarPanel.ts`
- [x] Create `src/ui/panels/TargetWindow.ts`
- [x] Create `src/ui/panels/MiniMapPanel.ts`

### Step 14: Panel Subclasses (Part B — complex panels)
- [x] Create `src/ui/panels/CombatLogPanel.ts` (filter row + 200-message window + Jump to Latest)
- [x] Create `src/ui/panels/CharacterSheetPanel.ts` (paper-doll + pending allocation UI)
- [x] Create `src/ui/panels/InventoryPanel.ts` (two-section + HTML5 DnD)
- [x] Create `src/ui/panels/SpellBookPanel.ts` (three-section + dual-mode DnD/click)

### Step 15: UIManager
- [x] Create `src/ui/UIManager.ts`

### Step 16: CSS Files
- [x] Create `src/styles/toolbar.css`
- [x] Create `src/styles/combat-log.css`
- [x] Create `src/styles/panel-grids.css`
- [x] Create `src/styles/death-modal.css`
- [x] Create `src/styles/tooltip.css`
- [x] Update `index.html` (link the 5 new CSS files)

### Step 17: GameManager Wiring
- [x] Update `src/boot/GameManager.ts` (+ `uiManager` field, `startUI()` method, dispose chain)

### Step 18: main.ts Cleanup
- [x] Update `src/boot/main.ts` (REMOVE temporary SHOW_DEATH_MODAL subscriber; no longer needed)

### Step 19: CombatScene Action Bar (Q13 = A from FD)
- [x] Update `src/scenes/CombatScene.ts` (replace IN COMBAT placeholder with 9-slot action bar)

### Step 20: MainMenuScene → UI Bootstrap
- [x] Update `src/scenes/MainMenuScene.ts` (after Play click, call `gameManager.startUI()` before/alongside the alert)

### Step 21: Unit Tests — Helpers + Model + Toolbar + UIManager
- [x] Create `tests/unit/ui/helpers/clamp.test.ts`
- [x] Create `tests/unit/ui/helpers/conColor.test.ts`
- [x] Create `tests/unit/ui/helpers/mapToMinimapCoords.test.ts`
- [x] Create `tests/unit/ui/panels/CombatLogModel.test.ts`
- [x] Create `tests/unit/ui/Toolbar.test.ts`
- [x] Create `tests/unit/ui/UIManager.test.ts`

### Step 22: Unit Tests — Panels
- [x] Create `tests/unit/ui/panels/Panel.test.ts` (via concrete test panel subclass)
- [x] Create `tests/unit/ui/panels/CharacterSheetPanel.test.ts`
- [x] Create `tests/unit/ui/panels/InventoryPanel.test.ts`
- [x] Create `tests/unit/ui/panels/SpellBookPanel.test.ts`
- [x] Create `tests/unit/ui/panels/CombatLogPanel.test.ts`
- [x] Create `tests/unit/ui/panels/BuffBarPanel.test.ts`
- [x] Create `tests/unit/ui/panels/TargetWindow.test.ts`
- [x] Create `tests/unit/ui/panels/MiniMapPanel.test.ts`

### Step 23: PBT Tests
- [x] Create `tests/pbt/ConColor.pbt.test.ts`
- [x] Create `tests/pbt/CombatLogModel.pbt.test.ts`
- [x] Create `tests/pbt/PanelClamp.pbt.test.ts`

### Step 24: E2E Tests
- [x] Create `tests/e2e/panel-drag.spec.ts`
- [x] Create `tests/e2e/combat-log.spec.ts`
- [x] Create `tests/e2e/toolbar.spec.ts`

### Step 25: Documentation
- [x] Create `aidlc-docs/construction/unit-5-ui/code/code-summary.md`

---

## Step Count and Scope

| Phase | Steps | Files |
|---|---|---|
| Config | 1-3 | 3 modified + 1 new (playwright.config.ts) |
| Types | 4 | 1 new + 2 modified |
| Helpers + defaults + model | 5-7 | 5 new |
| Core UI infra | 8-12 | 6 new |
| Panel subclasses | 13-14 | 7 new |
| UIManager | 15 | 1 new |
| CSS + HTML | 16 | 5 new + 1 modified |
| Wiring | 17-20 | 4 modified |
| Tests | 21-24 | 20 new (14 unit + 3 PBT + 3 e2e) |
| Docs | 25 | 1 new |
| **Total** | **25 steps** | **~50 files** |

---

## Story Traceability

| Requirement / Pattern | Steps |
|---|---|
| FR-03 EQ-style UI overlay | Steps 4, 8, 16 |
| FR-10 All 7 panels | Steps 13, 14 |
| FR-10 Drag/resize/close/minimize | Steps 8, 9 |
| NFR-06 Accessibility | Steps 12, 13, 14 |
| Pattern UI-P-01 Template method | Step 8 |
| Pattern UI-P-02/03 Drag | Steps 9, 19 |
| Pattern UI-P-04 Combat log scroll | Step 14 |
| Pattern UI-P-05 HTML5 DnD inventory | Step 14 |
| Pattern UI-P-06 Spell book dual-mode | Step 14 |
| Pattern UI-P-07 Z-order on click | Step 15 |
| Pattern UI-P-08 Tooltip manager | Step 10 |
| Pattern UI-P-10 Hotkey guard | Step 15 |
| Pattern UI-P-11 Render error containment | Step 8 |
| Pattern UI-P-12 Single keydown | Step 15 |
| Q11 Death modal migration | Steps 12, 15, 18 |
| Q13 Action bar | Step 19 |
| NFR-U5-PERF-01 60 FPS drag | Steps 9 (DragController uses transform) |
| NFR-U5-TEST PBT | Step 23 |
| NFR-U5-TEST E2E | Step 24 |
