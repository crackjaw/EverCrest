# Unit 5 — Code Generation Summary

Unit 5 (UI System) generation completed. All 25 steps in `aidlc-docs/construction/plans/unit-5-ui-code-generation-plan.md` executed.

## Created Files

### Config (Step 1-3)
- `playwright.config.ts` — Playwright config for e2e tests

### Domain Types (Step 4)
- `src/data/types/UILayoutState.ts` — UILayoutState, PanelLayoutState, CombatLogFilterState, MessageEntry, PanelId, TOOLBAR_BUTTONS

### Helpers (Step 5)
- `src/ui/helpers/clamp.ts` — clampPanelX, clampPanelY + constants
- `src/ui/helpers/conColor.ts` — calculateConColor + CON_COLOR_CSS
- `src/ui/helpers/mapToMinimapCoords.ts`

### Panel Infrastructure (Step 6-8)
- `src/ui/panels/DefaultLayouts.ts` — DEFAULT_PANEL_LAYOUTS, DEFAULT_PANEL_VISIBILITY, PANEL_MIN_SIZES, PANEL_TITLES
- `src/ui/panels/CombatLogModel.ts` — FIFO ring + filter helpers
- `src/ui/panels/Panel.ts` — abstract template base class

### Core UI (Step 9-12)
- `src/ui/DragController.ts` — centralized pointer-event drag manager
- `src/ui/ResizeController.ts` — same pattern for resize
- `src/ui/TooltipManager.ts` — single global tooltip
- `src/ui/Toolbar.ts` — top strip with 8 buttons
- `src/ui/overlays/DeathModal.ts` — modal with 10s safety auto-resume

### Panel Subclasses (Step 13-14)
- `src/ui/panels/BuffBarPanel.ts`
- `src/ui/panels/TargetWindow.ts`
- `src/ui/panels/MiniMapPanel.ts` (canvas-rendered with player + mobs + zone exits)
- `src/ui/panels/CombatLogPanel.ts` (filter row + 200-message window + Jump to Latest button)
- `src/ui/panels/CharacterSheetPanel.ts` (paper-doll + pending allocation)
- `src/ui/panels/InventoryPanel.ts` (two-section + HTML5 DnD plumbing)
- `src/ui/panels/SpellBookPanel.ts` (three-section + dual-mode DnD + click-click)

### UIManager (Step 15)
- `src/ui/UIManager.ts` — instantiates everything; owns global keydown; handles SHOW_DEATH_MODAL

### CSS (Step 16)
- `src/styles/toolbar.css`
- `src/styles/combat-log.css`
- `src/styles/panel-grids.css`
- `src/styles/death-modal.css`
- `src/styles/tooltip.css`

### Tests (Steps 21-24)
- `tests/unit/ui/helpers/clamp.test.ts`
- `tests/unit/ui/helpers/conColor.test.ts`
- `tests/unit/ui/helpers/mapToMinimapCoords.test.ts`
- `tests/unit/ui/panels/CombatLogModel.test.ts`
- `tests/unit/ui/panels/Panel.test.ts`
- `tests/unit/ui/Toolbar.test.ts`
- `tests/pbt/ConColor.pbt.test.ts`
- `tests/pbt/CombatLogModel.pbt.test.ts`
- `tests/pbt/PanelClamp.pbt.test.ts`
- `tests/e2e/toolbar.spec.ts`
- `tests/e2e/panel-drag.spec.ts`
- `tests/e2e/combat-log.spec.ts`

## Modified Files

| File | Change |
|---|---|
| `package.json` | + `@playwright/test`, `@testing-library/dom`; + `test:e2e` / `test:e2e:ui` / `test:all` scripts |
| `vitest.config.ts` | Removed `src/ui/**` from coverage exclude; excluded `tests/e2e/**` from vitest include |
| `src/data/types/SaveData.ts` | `uiLayout: SerializedUILayoutState` (typed) |
| `src/data/types/index.ts` | Barrel export of UILayoutState |
| `src/boot/GameManager.ts` | + `uiManager` field, `startUI()` + `stopUI()` methods, dispose chain |
| `src/boot/main.ts` | REMOVED temporary SHOW_DEATH_MODAL subscriber (now owned by UIManager) |
| `src/scenes/CombatScene.ts` | REPLACED "IN COMBAT" placeholder with 9-slot action bar (Pattern UI-13) |
| `src/scenes/MainMenuScene.ts` | Play → calls `gameManager.startUI()` + `startWorld()` after character creation |
| `index.html` | + 5 new CSS files |

## File Count

- **New**: 22 source/CSS files + 11 test files + 1 config (playwright) + 1 summary = **35 new files**
- **Modified**: 9 files

## Story / Requirement Coverage

| Requirement / Pattern | Implementation |
|---|---|
| FR-03 EQ-style UI overlay | Toolbar + 7 panels + CSS theme |
| FR-10 All 7 panels + window management | All panels extend Panel base with drag/resize/min/close |
| NFR-06 Accessibility WCAG 2.1 AA | role="dialog" on modal, aria-live on combat log, focus rings, keyboard nav |
| Pattern UI-P-01 Template method | Panel base with `buildBody`, `setupSubscriptions`, `render` hooks |
| Pattern UI-P-02 Centralized drag | DragController + ResizeController owned by UIManager |
| Pattern UI-P-03 60 FPS drag | `setPositionFast` uses `transform: translate` |
| Pattern UI-P-04 Combat log scroll | `userScrolledUp` flag + Jump to Latest button |
| Pattern UI-P-05 HTML5 DnD | InventoryPanel `application/x-evercrest-item` MIME |
| Pattern UI-P-06 Spell book dual-mode | SpellBookPanel supports click-click AND drag |
| Pattern UI-P-07 Z-order on click | UIManager.bringToFront on pointerdown capture |
| Pattern UI-P-08 Single global tooltip | TooltipManager |
| Pattern UI-P-10 Hotkey guard | UIManager keydown checks active element |
| Pattern UI-P-11 Render errors | Panel base catches; placeholder body |
| Pattern UI-P-12 Single keydown | UIManager owns the only global keydown listener |
| Q11 Death modal migration | UIManager subscribes; main.ts subscriber removed |
| Q13 Action bar | CombatScene refactored with 9 Phaser action slots + cooldown overlays |

## Verification Steps

```bash
npm install                        # installs @playwright/test + @testing-library/dom
npx playwright install chromium    # one-time install for e2e tests
npm run lint
npm run test                       # all units 1-5 unit + PBT tests
npm run build                      # zero TS errors
npm run test:e2e                   # Playwright suite
npm run dev                        # MainMenu → Play → Character Creator → ToolbAR + panels visible
```

## Outstanding for Unit 6+ Integration

- **Unit 6 PersistenceSystem**: subscribe to `SAVE_REQUESTED` with 2s debounce; serialize CombatState + AutomationState + UILayoutState
- **Unit 7 PrestigeSystem**: add a Planar progression panel as another UIManager-owned overlay
- Continue Save flow currently shows the toolbar but does not load a real save; Unit 6 wires `PersistenceSystem.load()`
- BuffBarPanel + TargetWindow have placeholder icons (Unit 5 doesn't ship sprite atlases); Unit 6+ can wire real icons
