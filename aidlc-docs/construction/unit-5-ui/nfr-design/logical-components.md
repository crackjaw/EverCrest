# Unit 5 — Logical Components

## Component: UIManager

**Location**: `src/ui/UIManager.ts`

```typescript
export class UIManager extends ServiceBase {
  private panels = new Map<PanelIdValue, Panel>();
  private toolbar: Toolbar | null = null;
  private dragController: DragController;
  private resizeController: ResizeController;
  private tooltipManager: TooltipManager;
  private nextZ = 100;
  private deathModal: DeathModal | null = null;
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
    private readonly gameManager: GameManager,
  ) {
    super(eventBus);
    this.dragController = new DragController(this);
    this.resizeController = new ResizeController(this);
    this.tooltipManager = new TooltipManager();
  }

  initialize(): void {
    this.ensureLayoutState();
    this.toolbar = new Toolbar(this);
    this.toolbar.mount();
    this.installGlobalKeydown();
    this.createAllPanels();
    this.applyLayoutFromState();
    this.subscribe(GameEvent.SHOW_DEATH_MODAL, (payload) => this.showDeathModal(payload));
  }

  // === Panel access ===
  getPanel<T extends Panel>(id: PanelIdValue): T;
  togglePanel(id: PanelIdValue): void;
  bringToFront(panel: Panel): void;

  // === Layout management ===
  resetLayout(): void;       // Pattern: preserves filters (Q8 = A from NFR Reqs)
  saveLayout(): void;

  // === Death modal ===
  private showDeathModal(payload: { debtAdded: number }): void;
  private hideDeathModal(): void;

  // === Tooltip ===
  getTooltipManager(): TooltipManager;

  // === Lifecycle ===
  protected override onDispose(): void {
    for (const panel of this.panels.values()) panel.dispose();
    this.toolbar?.dispose();
    this.dragController.dispose();
    this.resizeController.dispose();
    this.tooltipManager.hide();
    if (this.keydownHandler) {
      window.removeEventListener('keydown', this.keydownHandler);
    }
  }
}
```

---

## Component: Panel (Abstract Base)

**Location**: `src/ui/panels/Panel.ts`

Already specified in Pattern UI-P-01. Subclasses extend it.

---

## Component: DragController

**Location**: `src/ui/DragController.ts`

Pattern UI-P-02 + UI-P-03. Centralized drag state. Title bars register via `controller.beginDrag(panel, event)` on pointerdown.

```typescript
export class DragController {
  // ... per Pattern UI-P-02 ...
}
```

---

## Component: ResizeController

**Location**: `src/ui/ResizeController.ts`

Parallel to DragController; handles resize handle interactions. Same centralized pattern.

```typescript
export class ResizeController {
  beginResize(panel: Panel, event: PointerEvent): void;
  // ... uses transform during drag; transitions to width/height on pointerup
}
```

---

## Component: TooltipManager

**Location**: `src/ui/TooltipManager.ts`

Pattern UI-P-08. Single global tooltip element.

---

## Component: Toolbar

**Location**: `src/ui/Toolbar.ts`

```typescript
export class Toolbar {
  private el!: HTMLElement;

  constructor(private readonly uiManager: UIManager) {}

  mount(): void {
    this.el = document.createElement('div');
    this.el.className = 'evercrest-toolbar';
    for (const btn of TOOLBAR_BUTTONS) {
      const button = document.createElement('button');
      button.textContent = btn.label;
      button.dataset.testid = `toolbar-${btn.id}`;
      if (btn.isSettings) button.classList.add('settings-button');
      button.addEventListener('click', () => this.handleButtonClick(btn));
      this.el.appendChild(button);
    }
    document.body.appendChild(this.el);
  }

  private handleButtonClick(btn: ToolbarButton): void {
    if (btn.isSettings) {
      SettingsOverlay.show(this.uiManager.gameManager);
    } else if (btn.panelId) {
      this.uiManager.togglePanel(btn.panelId);
    }
  }

  dispose(): void {
    this.el?.remove();
  }
}
```

---

## Component: DeathModal

**Location**: `src/ui/overlays/DeathModal.ts`

```typescript
export interface DeathModalOptions {
  debtAdded: number;
  onRespawn: () => void;
}

export class DeathModal {
  private el: HTMLElement | null = null;
  private safetyTimer: number | null = null;

  show(opts: DeathModalOptions): void {
    if (this.el) return;
    this.el = document.createElement('div');
    this.el.className = 'evercrest-modal-blocker';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-labelledby', 'death-modal-title');
    this.el.setAttribute('data-testid', 'death-modal');
    // ... build panel with title + message + Respawn button ...
    document.body.appendChild(this.el);

    this.safetyTimer = window.setTimeout(() => {
      this.hide();
      opts.onRespawn();
    }, 10_000);
  }

  hide(): void {
    if (this.safetyTimer !== null) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    this.el?.remove();
    this.el = null;
  }
}
```

UIManager subscribes to `SHOW_DEATH_MODAL`, calls `pause()` on CombatEngine, shows the modal; Respawn click calls `characterSystem.respawn()` + `combatEngine.resume()`.

---

## Component: CombatLogModel

**Location**: `src/ui/panels/CombatLogModel.ts`

FIFO ring buffer mirroring Logger pattern.

```typescript
export class CombatLogModel {
  private buffer: MessageEntry[] = [];
  private nextId = 0;

  push(category: CombatLogCategory, text: string): void {
    this.buffer.push({ id: String(this.nextId++), timestamp: Date.now(), category, text });
    if (this.buffer.length > COMBAT_LOG_CAPACITY) this.buffer.shift();
  }

  getAll(): readonly MessageEntry[] { return [...this.buffer]; }
  clear(): void { this.buffer = []; this.nextId = 0; }
  get size(): number { return this.buffer.length; }
}
```

---

## Component: Panel Subclasses

**Locations**: `src/ui/panels/*.ts`

Each panel extends `Panel` and implements `buildBody`, `setupSubscriptions`, `render`. All ~150 lines each on average; details captured in functional-design.md frontend-components section.

- **CharacterSheetPanel**: paper-doll equipment slots + stat block + pending allocation UI
- **InventoryPanel**: two-section view; HTML5 DnD (Pattern UI-P-05)
- **SpellBookPanel**: three-section view; dual-mode DnD + click-click (Pattern UI-P-06)
- **CombatLogPanel**: 200-message visible window + filter row + auto-scroll (Pattern UI-P-04)
- **BuffBarPanel**: icon row + 1s interval for time text + tooltip
- **TargetWindow**: name + level + con color + HP bar
- **MiniMapPanel**: canvas-rendered player + mobs + zone exits

---

## Component: DefaultLayouts

**Location**: `src/ui/panels/DefaultLayouts.ts`

Exports `DEFAULT_PANEL_LAYOUTS` (per Rule UI-02) and `DEFAULT_PANEL_VISIBILITY` (per Rule UI-01).

---

## Component: Helpers

**Location**: `src/ui/helpers/`

- `clamp.ts` — `clampPanelX`, `clampPanelY` per Rule UI-06
- `conColor.ts` — `calculateConColor` + `CON_COLOR_CSS` map (re-exported convenience)
- `mapToMinimapCoords.ts` — Rule UI-09 implementation

---

## Component: CombatScene Action Bar Enhancement

**Location**: `src/scenes/CombatScene.ts` (modified)

Replace the placeholder "IN COMBAT" text with a row of 9 Phaser GameObjects:

```typescript
class CombatScene extends Phaser.Scene {
  private actionSlots: ActionBarSlot[] = [];

  create(): void {
    // ... existing damage number subscriptions ...
    this.buildActionBar();
  }

  private buildActionBar(): void {
    const slotWidth = 56, slotHeight = 56, gap = 4;
    const totalWidth = 9 * slotWidth + 8 * gap;
    const startX = (this.scale.width - totalWidth) / 2;
    const y = this.scale.height - 70;
    for (let i = 0; i < 9; i++) {
      const slot = new ActionBarSlot(this, startX + i * (slotWidth + gap), y, slotWidth, slotHeight, i);
      this.actionSlots.push(slot);
    }
    // Subscribe to memorization changes
    eventBus.on(GameEvent.STAT_CHANGED, () => this.refreshActionBar());
    eventBus.on(GameEvent.SPELL_CAST_COMPLETED, () => this.refreshActionBar());
    this.refreshActionBar();
  }
}
```

`ActionBarSlot` is a Phaser Container with sprite icon + text label + cooldown overlay. Click handler invokes `combatEngine.castSpell(slotIndex)`.

---

## File Additions (Unit 5 Code Generation)

### Source
- `src/ui/UIManager.ts`
- `src/ui/DragController.ts`
- `src/ui/ResizeController.ts`
- `src/ui/TooltipManager.ts`
- `src/ui/Toolbar.ts`
- `src/ui/panels/Panel.ts` (abstract base)
- `src/ui/panels/CharacterSheetPanel.ts`
- `src/ui/panels/InventoryPanel.ts`
- `src/ui/panels/SpellBookPanel.ts`
- `src/ui/panels/CombatLogPanel.ts`
- `src/ui/panels/CombatLogModel.ts`
- `src/ui/panels/BuffBarPanel.ts`
- `src/ui/panels/TargetWindow.ts`
- `src/ui/panels/MiniMapPanel.ts`
- `src/ui/panels/DefaultLayouts.ts`
- `src/ui/overlays/DeathModal.ts`
- `src/ui/helpers/clamp.ts`
- `src/ui/helpers/conColor.ts`
- `src/ui/helpers/mapToMinimapCoords.ts`
- `src/styles/toolbar.css`
- `src/styles/combat-log.css`
- `src/styles/panel-grids.css`
- `src/styles/death-modal.css`
- `src/styles/tooltip.css`
- `playwright.config.ts`

### Data Types
- `src/data/types/UILayoutState.ts` (new — replaces placeholder)
- `src/data/types/index.ts` (barrel)
- `src/data/types/SaveData.ts` (typed uiLayout)

### Tests
- `tests/unit/ui/panels/*.test.ts` (8 unit tests — one per panel + Model)
- `tests/unit/ui/helpers/*.test.ts` (3 helper tests)
- `tests/unit/ui/Toolbar.test.ts`
- `tests/unit/ui/UIManager.test.ts`
- `tests/pbt/ConColor.pbt.test.ts`
- `tests/pbt/CombatLogModel.pbt.test.ts`
- `tests/pbt/PanelClamp.pbt.test.ts`
- `tests/e2e/panel-drag.spec.ts`
- `tests/e2e/combat-log.spec.ts`
- `tests/e2e/toolbar.spec.ts`

### Modified
- `package.json` — add `@playwright/test`, `@testing-library/dom`, new scripts
- `vitest.config.ts` — remove `src/ui/**` from coverage exclude
- `src/data/types/SaveData.ts` — typed `uiLayout: SerializedUILayoutState`
- `src/data/types/index.ts` — barrel
- `src/boot/GameManager.ts` — instantiate UIManager (lazy in GameScene placeholder; for v1.0 wired in main.ts post-bootstrap)
- `src/boot/main.ts` — REMOVE temporary SHOW_DEATH_MODAL subscriber; instantiate UIManager after GameScene mounts (for now, after MainMenuScene → user clicks Play)
- `src/scenes/CombatScene.ts` — replace IN COMBAT placeholder with action bar (Pattern UI-P + UI-13)
- `src/scenes/PreloadScene.ts` — preload spell + buff icon atlases (placeholder paths for v1.0)
- `index.html` — link new CSS files

---

## Wiring Summary

**Construction order** (within `GameManager.initialize()` followed by GameScene creation):
1. Existing services up through Unit 4 (DataManager, CharacterSystem, WorldSystem, CombatEngine, AutomationSystem)
2. `GameManager.startUI()` is a new method that lazily constructs `UIManager` once GameScene mounts (since UIManager needs DOM access — analogous to AudioManager's lazy-init pattern from Unit 1)

```typescript
// In GameManager:
uiManager: UIManager | null = null;

startUI(): UIManager {
  if (this.uiManager) return this.uiManager;
  this.uiManager = new UIManager(this.eventBus, this.gameState, this.dataManager, this);
  this.uiManager.initialize();
  return this.uiManager;
}
```

GameScene (which doesn't fully exist yet — v1.0 stub) calls `gameManager.startUI()` in its `create()`. For v1.0 with no GameScene, the existing MainMenuScene Play button flow calls `startUI()` after starting a placeholder GameScene.

---

## DEPRECATED / REMOVED in Unit 5

- `src/boot/main.ts` — Temporary `SHOW_DEATH_MODAL` subscriber removed. The `installDeathModalSubscriber()` function is deleted. UIManager owns this now.
- CombatScene's placeholder `renderActionBar()` is replaced with the real `buildActionBar()` (Pattern UI-P + UI-13).
