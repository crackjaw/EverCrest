# EverCrest — Component Definitions

**Architecture Decisions Applied:**
- Scene Architecture: Extended (5 scenes — Boot, Preload, MainMenu, GameScene, CombatScene)
- UI Architecture: Full HTML/CSS overlay (Phaser canvas = game world only)
- State Management: Layered (central `GameState` + `EventBus`)
- Service Organization: Central `GameManager` with constructor DI
- Data: JSON files loaded at runtime by Phaser
- Granularity: Coarse-grained (fewer, larger components)
- Window Management: Full EQ-style (draggable, resizable, closeable, minimizable)
- Automation: Ability-purchased via Automation Points (AP)

---

## Core / Infrastructure Components

### GameManager
- **Type**: Service Container / Orchestrator (singleton, created in BootScene)
- **Responsibilities**:
  - Creates and owns all service instances in dependency order
  - Provides typed service accessors to Phaser scenes via `Phaser.Registry`
  - Coordinates game bootstrap (data loading → state initialization → system startup)
  - Handles game shutdown and cleanup

### GameState
- **Type**: Central State Object (owned by GameManager)
- **Responsibilities**:
  - Single source of truth for all mutable game data
  - Holds: `CharacterState`, `InventoryState`, `CombatState`, `WorldState`, `PrestigeState`, `AutomationState`, `SettingsState`, `UILayoutState`
  - All reads are direct field access; writes go through domain systems which then emit EventBus events
  - Serialized to/from JSON for persistence

### EventBus
- **Type**: Phaser.Events.EventEmitter (singleton, shared via GameManager)
- **Responsibilities**:
  - Cross-system communication channel for state change notifications
  - Systems emit events after mutating GameState; other systems subscribe to react
  - Decouples UI panels from game systems (UI listens to events, doesn't call systems directly)
  - Named event constants defined in `src/events/GameEvents.ts`

### DataManager
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Wraps Phaser's asset cache with typed accessors
  - Provides: `getMobDefinition(id)`, `getItemDefinition(id)`, `getZoneDefinition(id)`, `getClassDefinition(id)`, `getSpellDefinition(id)`
  - Validates JSON schema on load (fail fast if data is malformed)
  - All game data originates from JSON files in `public/data/`

---

## Phaser Scenes

### BootScene
- **Type**: Phaser.Scene
- **Responsibilities**:
  - Minimal Phaser initialization
  - Creates `GameManager` and registers it in `this.registry`
  - Loads only critical bootstrap assets (loading bar sprite)
  - Transitions to `PreloadScene`

### PreloadScene
- **Type**: Phaser.Scene
- **Responsibilities**:
  - Loads all game assets: JSON data files, sprite sheets, audio files
  - Displays loading progress bar
  - Initializes `DataManager` with loaded JSON after Phaser cache is populated
  - Checks localStorage for existing save; sets `GameState.hasSave` flag
  - Transitions to `MainMenuScene`

### MainMenuScene
- **Type**: Phaser.Scene
- **Responsibilities**:
  - Renders EverCrest title screen (pixel art logo, atmospheric background)
  - "New Game" button: initializes a fresh `GameState`, starts `GameScene`
  - "Continue" button (visible if save exists): loads `GameState` from localStorage, starts `GameScene`
  - "Settings" button: opens settings overlay (audio volume, UI scale, graphics options)
  - Credits display

### GameScene
- **Type**: Phaser.Scene (primary persistent game scene)
- **Responsibilities**:
  - Renders zone background (pixel art tile map or sprite)
  - Renders player character sprite and mob sprites
  - Manages Phaser camera, world bounds, sprite animations
  - Triggers `CombatScene` launch when combat begins
  - Hosts HTML/CSS overlay container (`<div id="ui-overlay">`) positioned over canvas
  - Receives zone transition events from `WorldSystem`; swaps background assets

### CombatScene
- **Type**: Phaser.Scene (launched on top of GameScene during combat)
- **Responsibilities**:
  - Renders combat visual effects (spell animations, hit sparks, projectiles)
  - Does NOT hold game logic; drives visuals in response to EventBus combat events
  - Manages combat-specific Phaser particle emitters and tweens
  - Shuts down cleanly when combat ends (combat end event received)

---

## Character Components

### CharacterSystem
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Manages the player character's class, base stats (STR, STA, INT, WIS, AGI, DEX, CHA), derived stats (HP, MP, AC, ATK)
  - Handles equipment: equip/unequip items, stat recalculation on gear change
  - Manages skill list and spell list per class; memorized spell slots (9 slots, EQ-style)
  - Handles leveling: XP addition, level-up triggers, stat gains per level, HP/MP increase
  - Manages death penalty: XP debt tracking and gradual debt reduction on kills
  - Exposes stat queries used by `CombatEngine` for calculations

---

## World Components

### WorldSystem
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Owns zone graph: which zones connect to which, and unlock conditions
  - Manages active zone: loads zone definition from `DataManager`, notifies `GameScene` to swap background
  - Runs mob spawner for active zone: creates `MobInstance` objects from zone's mob pool at configured spawn rates
  - Manages mob HP state during combat (delegated updates from `CombatEngine`)
  - Handles loot generation: rolls loot table when mob dies, calls `CharacterSystem` to add to inventory

---

## Combat Components

### CombatEngine
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Implements the 6-second combat tick loop (matches EQ's server tick)
  - **Active phase**: resolves player melee attacks, spell casts, and mob attacks each tick
  - **Idle phase**: runs `AutomationSystem`'s camp script each tick without manual input
  - Hit/miss calculation: uses ATK, AC, and level differential formulas
  - Spell resolution: mana cost, cast time countdown, spell effect application
  - XP award on mob death; notifies `CharacterSystem`
  - Death resolution: logs death event, applies XP debt, resets combat state
  - Emits all combat events to `EventBus` (hit, miss, spell, xp, death, level-up, loot)

---

## Automation Components

### AutomationSystem
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Manages Automation Points (AP) — the purchased-ability currency earned through gameplay milestones
  - Owns the automation ability tree: which abilities are purchased, their AP costs
  - **Abilities (purchasable)**: Auto-Attack, Auto-Pull, Auto-Rest (meditate on low mana), Auto-Loot, Camp Script (full idle automation), Auto-Sell Filter
  - Provides `runAutomationTick()` called each combat tick when idle mode is active
  - Automation state persisted in `GameState.AutomationState`

---

## UI Components

### UIManager
- **Type**: Service + DOM Coordinator (owned by GameManager)
- **Responsibilities**:
  - Creates and manages all Panel instances
  - Injects HTML overlay `<div>` into the DOM over the Phaser canvas
  - Routes EventBus events to the appropriate panel's `refresh()` method
  - Manages panel z-ordering (click-to-front behavior, EQ-style)
  - Persists panel layout (position, size, visibility) to `GameState.UILayoutState`

### Panel (base class)
- **Type**: DOM Component (HTML/CSS)
- **Responsibilities**:
  - Abstract base for all EQ-style UI panels
  - **Drag**: mouse/touch drag via `mousedown`/`mousemove`/`mouseup`; position clamped to viewport
  - **Resize**: resize handle in bottom-right corner; min/max size constraints
  - **Close**: close button hides panel (not destroyed); `UIManager` can reopen
  - **Minimize**: minimize button collapses to title bar only; click title to restore
  - Raises `UIEvents.PANEL_MOVED` and `UIEvents.PANEL_RESIZED` events for layout persistence
  - Subclasses implement `render(state: GameState)` to populate panel content

### CharacterSheetPanel (extends Panel)
- **Type**: UI Panel
- **Responsibilities**: Displays character name, class, level, XP bar, all stats (base + equipped), equipment slot grid with item icons, total weight

### InventoryPanel (extends Panel)
- **Type**: UI Panel
- **Responsibilities**: 10-column grid of item slots; item icons with quantity; hover tooltip (item name, stats, weight, lore); click to equip/drop/inspect; drag-to-equip to character sheet slots

### SpellBookPanel (extends Panel)
- **Type**: UI Panel
- **Responsibilities**: Two sections — memorized spell bar (9 slots, drag-to-slot) and full available spell list; spell icons with name, mana cost, cast time; click memorized slot to cast (active phase)

### CombatLogPanel (extends Panel)
- **Type**: UI Panel
- **Responsibilities**: Auto-scrolling message feed; color-coded messages (melee hits, spell effects, XP, system messages); filterable (show/hide message types); max 500 retained entries

### BuffBarPanel (extends Panel)
- **Type**: UI Panel
- **Responsibilities**: Row of buff/debuff icons with duration countdown ring; hover shows buff name, effect, remaining duration; expired buffs auto-removed

### TargetWindow (extends Panel)
- **Type**: UI Panel
- **Responsibilities**: Target name, level, faction (con color: green/blue/white/yellow/red); HP bar with numeric/percentage; "con" color follows EQ's system (green = trivial to dark red = very hard)

### MiniMapPanel (extends Panel)
- **Type**: UI Panel
- **Responsibilities**: Renders active zone's pixel map; player position indicator; known mob spawn locations; zone exit markers; click to navigate (if out-of-combat)

---

## Persistence Components

### PersistenceSystem
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Auto-save: timer fires every 30 seconds; also triggers on level-up, zone change, major loot
  - Serializes `GameState` to versioned JSON; writes to `localStorage` key `evercrest_save_v{N}`
  - Deserializes on load; runs `SaveMigrator` if version mismatch detected
  - Export: serializes current save and triggers browser file download (`evercrest_save.json`)
  - Import: reads uploaded JSON file, validates schema, runs migration if needed, loads into `GameState`
  - Validates save data integrity on load (checksum or hash comparison — SECURITY-13)

---

## Audio Components

### AudioManager
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Wraps Phaser's `SoundManager`; all audio access goes through this component
  - **Music**: zone-specific looping tracks; cross-fades on zone transition (0.5s fade out / in)
  - **SFX**: plays named sound effects triggered by EventBus events (attack hit, spell cast, level-up fanfare, UI click, death knell, item equip)
  - **Volume**: separate `musicVolume` and `sfxVolume` (0.0–1.0); persisted in `GameState.SettingsState`
  - **Toggle**: master mute; individual music/SFX mute; persisted in settings

---

## Prestige Components

### PrestigeSystem
- **Type**: Service (owned by GameManager)
- **Responsibilities**:
  - Monitors `CombatEngine` events for Plane of Time final boss defeat
  - On ascension trigger: increments `PrestigeState.ascensionCount`, unlocks Planar Level track
  - Manages Planar Levels (1–30): separate XP track, separate stat bonuses
  - Manages Marks of Ro currency: earned via Planar combat; spent on cosmetic and power upgrades in Planar Shop
  - Multiple ascensions increase Planar tier (each adds a tier multiplier to Marks of Ro gains)
  - Does NOT reset character progress; all prior gear and levels retained
