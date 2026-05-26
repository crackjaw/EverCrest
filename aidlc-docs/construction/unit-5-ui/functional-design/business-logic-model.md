# Unit 5 — Business Logic Model

## UIManager Lifecycle

UIManager is created lazily in `GameScene.create()` (when GameScene lands; for v1.0, GameScene rendering is minimal but the lazy-init slot exists per Unit 1 design).

```
constructor(eventBus, gameState, dataManager, gameManager):
  this.panels = new Map<PanelIdValue, Panel>()

initialize():
  // 1. Mount the overlay container (already created in index.html as #ui-overlay)
  // 2. Mount the toolbar
  this.toolbar = new Toolbar(this)
  this.toolbar.mount()
  // 3. Subscribe to global events
  this.subscribeGlobal()
  // 4. Instantiate panels and apply saved layout (or defaults if missing)
  this.createAllPanels()
  this.applyLayoutFromState()
  // 5. Apply visibility per Q1 = B (modern overlay default)
  this.applyDefaultVisibility()
  // 6. Subscribe to SHOW_DEATH_MODAL (Q11 = A — replaces Unit 4 main.ts temporary)
  this.subscribe(SHOW_DEATH_MODAL, (payload) => this.showDeathModal(payload))

dispose():
  for panel in this.panels.values(): panel.dispose()
  this.toolbar.dispose()
  this.unsubscribeGlobal()
```

---

## Toolbar Behavior

```
class Toolbar:
  mount():
    create <div class="evercrest-toolbar"> with one button per TOOLBAR_BUTTONS
    install global Escape keydown handler (mid-game settings open — Q15 = A)

  onButtonClick(button):
    if button.isSettings:
      SettingsOverlay.show(this.uiManager.gameManager)
    else if button.panelId:
      const panel = this.uiManager.getPanel(button.panelId)
      panel.toggleVisible()

  dispose():
    remove DOM; remove Escape listener
```

---

## Panel Base Class Behavior

### Mount Flow

```
mount(host: HTMLElement):
  this.root = document.createElement('div')
  this.root.className = 'panel'
  this.root.style.position = 'absolute'
  applyLayoutState(this.defaultLayout)
  this.titleBar = createTitleBar()
  this.body = createBody()
  this.resizeHandle = createResizeHandle()
  this.root.append(this.titleBar, this.body, this.resizeHandle)
  host.appendChild(this.root)
  installDragHandlers()
  installResizeHandlers()
  installMinCloseButtons()
  setupSubscriptions()
  render()
```

### Drag Flow (Q12 = A: Clamp to viewport)

```
onTitleBarMouseDown(event):
  this.dragging = true
  this.dragOffsetX = event.clientX - this.root.offsetLeft
  this.dragOffsetY = event.clientY - this.root.offsetTop
  add window.mousemove listener
  add window.mouseup listener

onMouseMove(event):
  if not this.dragging: return
  let newX = event.clientX - this.dragOffsetX
  let newY = event.clientY - this.dragOffsetY
  // Clamp so the title bar stays at least 24px on-screen
  newX = clamp(-this.root.offsetWidth + 24, window.innerWidth - 24, newX)
  newY = clamp(0, window.innerHeight - 24, newY)
  this.root.style.left = newX + 'px'
  this.root.style.top = newY + 'px'

onMouseUp(event):
  this.dragging = false
  remove listeners
  this.persistLayout()
```

### Resize Flow (Q14 = A: Per-panel min, no max)

```
onResizeHandleMouseDown(event):
  this.resizing = true
  this.resizeStartX = event.clientX
  this.resizeStartY = event.clientY
  this.resizeStartW = this.root.offsetWidth
  this.resizeStartH = this.root.offsetHeight

onMouseMove (when resizing):
  let newW = max(this.minWidth, this.resizeStartW + (event.clientX - this.resizeStartX))
  let newH = max(this.minHeight, this.resizeStartH + (event.clientY - this.resizeStartY))
  this.root.style.width = newW + 'px'
  this.root.style.height = newH + 'px'

onMouseUp:
  this.resizing = false
  this.persistLayout()
```

### Minimize / Close

```
minimize():
  this.layout.isMinimized = !this.layout.isMinimized
  this.root.classList.toggle('minimized')
  this.persistLayout()

close():
  this.layout.isVisible = false
  this.root.style.display = 'none'
  this.persistLayout()

show():
  this.layout.isVisible = true
  this.root.style.display = 'block'
  this.persistLayout()

toggleVisible():
  if this.layout.isVisible: close()
  else: show()
```

### Persistence

```
persistLayout():
  uiLayoutState.panels[this.id] = {
    x, y, width, height, isVisible, isMinimized
  }
  eventBus.emit(PANEL_MOVED or PANEL_RESIZED, { panelId, ... })
  eventBus.emit(SAVE_REQUESTED, {})    // 2s debounced by Unit 6
```

---

## Panel-Specific Render Behaviors

### CharacterSheetPanel
- Body silhouette layout (Q6 = A): SVG-like positioning of 21 slot divs
- Sections: name + class + level header; stat block (STR/STA/INT/WIS/AGI/DEX/CHA + derived HP/MP/AC/ATK); equipment paper-doll; "Allocate Points" section if `unallocatedStatPoints > 0`
- Subscribes to: STAT_CHANGED, LEVEL_UP, ITEM_LOOTED (re-renders on any of these)

### InventoryPanel
- Two-section (Q5 = A):
  - Top 4×2 container grid (8 slots); clicking a container that holds a bag selects it (highlight) and updates `selectedInventoryContainerIndex`
  - Bottom section shows sub-slots of the selected bag (or hidden if no bag selected)
- Subscribes to: ITEM_LOOTED, STAT_CHANGED (equipment changes)

### SpellBookPanel
- Three sections (Q10 = B):
  - Top: 9-slot memorized bar with drag-to-reorder
  - Middle: scrollable list of known spells grouped by level
  - Bottom: spell preview (name, description, mana, cast time, damage/heal range)
- Subscribes to: LEVEL_UP (new spells unlocked), STAT_CHANGED (mana cost color hints)

### CombatLogPanel
- 1000-entry FIFO ring buffer (`CombatLogModel`)
- Subscribes to: COMBAT_HIT, COMBAT_MISS, COMBAT_SPELL, SPELL_CAST_STARTED, SPELL_CAST_COMPLETED, ITEM_LOOTED, XP_GAINED, LEVEL_UP, ZONE_CHANGED
- Each event converts to a `MessageEntry` with category + color
- Filter checkboxes at top of panel (Q4 = A)

### BuffBarPanel
- Icon + small "MM:SS" time text (Q7 = B); hover tooltip with full details
- Subscribes to: BUFF_APPLIED, BUFF_EXPIRED; also ticks every 1 second to update remaining-time text

### TargetWindow
- Shows target name, level, HP bar, con color (Q8 = A)
- Subscribes to: COMBAT_STARTED, COMBAT_ENDED, COMBAT_HIT, COMBAT_MOB_DIED, DAMAGE_DEALT
- When inCombat is false, panel shows "No target"

### MiniMapPanel
- Renders zone background (or solid color if no asset)
- Shows player position (center for v1.0 — no positional movement) + active mob dots + zone exit markers (Q9 = D)
- Subscribes to: ZONE_CHANGED, MOB_SPAWNED, MOB_DESPAWNED, COMBAT_MOB_DIED

---

## Default Visibility (Q1 = B Modern Overlay)

On first load (no saved layout) or when "Reset Layout" is pressed:

| Panel | Visible by Default? | Notes |
|---|---|---|
| Combat Log | Yes | Top-right corner |
| Target Window | Yes | Top-left corner |
| Buff Bar | Yes | Top-center, horizontal strip |
| Character Sheet | No | Player opens via toolbar |
| Inventory | No | Player opens via toolbar |
| Spell Book | No | Player opens via toolbar |
| Mini-Map | Yes | Bottom-right corner |

Toolbar is always visible (top of screen).

---

## Death Modal (Q11 = A)

`UIManager.showDeathModal(payload)`:

```
showDeathModal({ killedByMobId, debtAdded }):
  gameManager.combatEngine?.pause()
  const safetyTimer = setTimeout(() => {
    gameManager.combatEngine?.resume()
    this.hideDeathModal()
  }, 10_000)

  this.deathModal = new DeathModal({
    debtAdded,
    onRespawn: () => {
      clearTimeout(safetyTimer)
      this.hideDeathModal()
      gameManager.characterSystem?.respawn()
      gameManager.combatEngine?.resume()
    },
  })
  this.deathModal.mount(document.body)
```

The temporary subscriber in `main.ts` (Unit 4) is removed in Unit 5 code generation.

---

## Combat Log Filtering (Q4 = A)

The CombatLogPanel renders a filter strip at the top:

```
┌─ Combat Log ──────────────────────────[_][x]┐
│ [✓] Hits  [✓] Misses  [✓] Spells  [✓] Loot │
│ [✓] XP    [✓] System                          │
├─────────────────────────────────────────────┤
│ [12:34:56] You hit a goblin warrior for 12.  │
│ [12:34:56] A goblin warrior misses you.       │
│ ...                                           │
└──────────────────────────────────────────────┘
```

The filter state lives in `UILayoutState.combatLogFilters`. The panel renders only entries whose category is enabled in the current filter state.

---

## Initial Render

When UIManager.initialize() runs:
1. Read `gameState.uiLayout` (loaded by Unit 6 on save load, or `emptyUILayoutState()` on new character)
2. For each panel: apply layout if present; else use `defaultLayout`; clamp to current viewport
3. Render each panel based on current state

The initial render is the only time panels touch state for read-only initialization. After that, they re-render only on subscribed events.
