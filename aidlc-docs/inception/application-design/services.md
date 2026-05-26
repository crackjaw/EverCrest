# EverCrest — Service Definitions and Orchestration

## Service Architecture Overview

EverCrest uses a **Central GameManager** pattern with constructor-based dependency injection. All services are owned by `GameManager`, which is created once in `BootScene` and stored in Phaser's `Game.registry` for access by any scene.

```
Phaser.Game.registry
    └── 'gameManager' → GameManager
            ├── GameState           (state store)
            ├── EventBus            (notification bus)
            ├── DataManager         (asset/data access)
            ├── CharacterSystem     (character logic)
            ├── WorldSystem         (zone/mob/loot)
            ├── CombatEngine        (combat loop)
            ├── AutomationSystem    (idle progression)
            ├── PrestigeSystem      (ascension)
            ├── PersistenceSystem   (save/load)
            ├── AudioManager        (music/SFX)
            └── UIManager           (panel coordination)
```

---

## Bootstrap Sequence

Services must be initialized in dependency order:

```
Step 1:  GameState       — created first (no dependencies)
Step 2:  EventBus        — created second (no dependencies)
Step 3:  DataManager     — wraps Phaser cache (available after PreloadScene completes)
Step 4:  CharacterSystem — depends on GameState, EventBus, DataManager
Step 5:  WorldSystem     — depends on GameState, EventBus, DataManager
Step 6:  CombatEngine    — depends on GameState, EventBus, CharacterSystem, WorldSystem, AutomationSystem*
Step 7:  AutomationSystem— depends on GameState, EventBus
         (* CombatEngine receives AutomationSystem via setter after both are created)
Step 8:  PrestigeSystem  — depends on GameState, EventBus, CharacterSystem
Step 9:  PersistenceSystem — depends on GameState, EventBus
Step 10: AudioManager    — depends on Phaser SoundManager (available in GameScene), GameState
Step 11: UIManager       — depends on GameState, EventBus, DOM container (available in GameScene)
```

`AudioManager` and `UIManager` are initialized lazily when `GameScene` starts (they require Phaser scene context).

---

## Service Definitions

### GameManager (Orchestrator)

**Role**: Service container and bootstrap coordinator.

**Responsibilities**:
- Instantiates services in dependency order
- Exposes typed `getService<T>()` accessor
- Stored in `Phaser.Game.registry` under key `'gameManager'`
- Scene access pattern:
  ```typescript
  const gm = this.registry.get('gameManager') as GameManager;
  const combat = gm.getService(CombatEngine);
  ```

**Lifecycle events**:
- `initialize(phaserCache)` — called by `PreloadScene.create()` after assets loaded
- `startGame(classId)` — called by `MainMenuScene` on "New Game"; runs `PersistenceSystem.save()` after init
- `loadGame()` — called by `MainMenuScene` on "Continue"; runs `PersistenceSystem.load()`

---

### DataManager (Data Access Layer)

**Role**: Typed facade over Phaser's JSON asset cache.

**Orchestration**:
- Initialized by `GameManager.initialize()` after `PreloadScene` has loaded all JSON files
- All other services call `DataManager` for game data (never access Phaser cache directly)

**Data files loaded** (`public/data/`):
| File | Contents |
|---|---|
| `classes.json` | Class definitions (name, base stats, skill/spell lists) |
| `zones.json` | Zone definitions (name, background key, mob pool, music track, connections) |
| `mobs.json` | Mob definitions (stats, XP, loot table reference, con level, faction) |
| `items.json` | Item definitions (name, slot, stats, weight, lore, rarity) |
| `spells.json` | Spell definitions (name, mana cost, cast time, effect, level requirement) |
| `loot-tables.json` | Loot tables (mob-to-item probability mappings) |

---

### CharacterSystem (Character Domain)

**Role**: Owner of all character logic.

**Orchestration**:
- Reads from `GameState.character` and `GameState.inventory`
- Writes to `GameState.character` and `GameState.inventory`
- Emits via `EventBus`: `LEVEL_UP`, `XP_GAINED`, `STAT_CHANGED`
- Called by `CombatEngine` to apply damage, award XP, and query ATK/AC/HP/MP
- Called by `UIManager` to provide data to `CharacterSheetPanel` and `InventoryPanel`

---

### WorldSystem (World Domain)

**Role**: Zone graph, mob lifecycle, and loot resolution.

**Orchestration**:
- Reads from `GameState.world`
- Writes to `GameState.world` (active zone, mob instances, spawn timers)
- Emits via `EventBus`: `ZONE_CHANGED`, `MOB_SPAWNED`, `MOB_DESPAWNED`, `ITEM_LOOTED`
- `GameScene` listens to `ZONE_CHANGED` to swap background sprites
- `CombatEngine` calls `WorldSystem.getActiveMobs()` to target; calls `updateMobHP()` and `despawnMob()` when mob dies
- `WorldSystem.tick()` called every 1 second by `GameScene.update()` for respawn timers

---

### CombatEngine (Combat Domain)

**Role**: 6-second tick combat loop — the core incremental mechanic.

**Orchestration**:
- Receives `CharacterSystem`, `WorldSystem`, `AutomationSystem` at construction
- `GameScene` calls `CombatEngine.tick()` every 6,000ms via Phaser's `time.addEvent`
- Calls `CharacterSystem.meleeAttack()` formulas (ATK/AC/level diff) each tick
- Calls `AutomationSystem.runAutomationTick()` when in idle mode
- Emits via `EventBus`: `COMBAT_HIT`, `COMBAT_MISS`, `COMBAT_SPELL`, `COMBAT_MOB_DIED`, `COMBAT_PLAYER_DIED`, `XP_GAINED`, `BUFF_APPLIED`, `BUFF_EXPIRED`
- `CombatScene` listens to all combat events to drive visual effects
- `CombatLogPanel` listens to all combat events to write log messages

---

### AutomationSystem (Automation Domain)

**Role**: Idle progression — purchased automation abilities.

**Orchestration**:
- Reads/writes `GameState.automation` (purchased abilities, AP balance)
- `CombatEngine` calls `AutomationSystem.runAutomationTick()` each combat tick when `GameState.automation.idleModeActive` is true
- Emits `AUTOMATION_TICK` events consumed by `CombatLogPanel` to show automation messages
- AP awards triggered by `EventBus.on(LEVEL_UP)` and `EventBus.on(COMBAT_MOB_DIED)` milestone counters

---

### PrestigeSystem (Prestige Domain)

**Role**: Plane of Power ascension — the non-resetting prestige loop.

**Orchestration**:
- Listens to `EventBus.on(COMBAT_MOB_DIED)` to detect Plane of Time boss kills
- On ascension: writes to `GameState.prestige`, emits `PRESTIGE_ASCENDED`
- `UIManager` listens to `PRESTIGE_ASCENDED` to show the Planar progression panel
- Planar XP awarded by `CombatEngine` after detecting active Planar track

---

### PersistenceSystem (Persistence Domain)

**Role**: Save, load, export, import, and auto-save.

**Orchestration**:
- Subscribes to `EventBus` events that trigger auto-save: `LEVEL_UP`, `ZONE_CHANGED`, `ITEM_LOOTED` (for notable drops)
- Auto-save timer: `setInterval` every 30,000ms (started when game begins)
- `MainMenuScene` calls `PersistenceSystem.hasSave()` and `PersistenceSystem.load()`
- Settings panel exposes export/import buttons calling `PersistenceSystem.exportSave()` and `PersistenceSystem.importSave()`
- **Data integrity** (SECURITY-13): saves include a SHA-256 hash of serialized state; validated on load

---

### AudioManager (Audio Domain)

**Role**: All music and SFX playback.

**Orchestration**:
- Initialized in `GameScene.create()` with Phaser's `this.sound` manager
- Subscribes to `EventBus` events to trigger SFX:
  - `COMBAT_HIT` → `playSFX(SFXId.MELEE_HIT)`
  - `COMBAT_MISS` → `playSFX(SFXId.MELEE_MISS)`
  - `COMBAT_SPELL` → `playSFX(SFXId.SPELL_CAST)`
  - `LEVEL_UP` → `playSFX(SFXId.LEVEL_UP)`
  - `COMBAT_PLAYER_DIED` → `playSFX(SFXId.DEATH)`
  - `ZONE_CHANGED` → `playZoneMusic(event.zoneId)`
  - `ITEM_LOOTED` → `playSFX(SFXId.LOOT_DROP)`

---

### UIManager (UI Domain)

**Role**: Panel lifecycle, layout, and event routing.

**Orchestration**:
- Initialized in `GameScene.create()` after Phaser canvas is mounted
- Creates the `<div id="ui-overlay">` and injects all Panel instances
- Subscribes to all relevant `EventBus` events; calls `panel.render(state)` on affected panels
- `Panel.render()` is cheap (DOM diffing optional); called on state change events only
- Layout persistence: `EventBus.on(PANEL_MOVED/RESIZED)` → `UIManager.saveLayout()`

---

## Cross-Service Interaction Summary

| Event | Emitter | Consumers |
|---|---|---|
| `LEVEL_UP` | CharacterSystem | UIManager (CharacterSheetPanel), AudioManager (SFX), AutomationSystem (AP milestone) |
| `XP_GAINED` | CombatEngine | UIManager (XP bar update), CharacterSystem (debt reduction) |
| `COMBAT_HIT/MISS/SPELL` | CombatEngine | CombatScene (visual FX), CombatLogPanel, AudioManager (SFX) |
| `COMBAT_MOB_DIED` | CombatEngine | WorldSystem (despawn, respawn), CharacterSystem (XP), PrestigeSystem (milestone check) |
| `COMBAT_PLAYER_DIED` | CombatEngine | CharacterSystem (XP debt), AudioManager (death SFX), UIManager (death overlay) |
| `ZONE_CHANGED` | WorldSystem | GameScene (background swap), AudioManager (zone music), MiniMapPanel |
| `ITEM_LOOTED` | WorldSystem | UIManager (InventoryPanel), AudioManager (SFX), PersistenceSystem (auto-save trigger) |
| `PRESTIGE_ASCENDED` | PrestigeSystem | UIManager (Planar panel), AudioManager (fanfare) |
| `SAVE_COMPLETED` | PersistenceSystem | UIManager (save indicator flash) |
