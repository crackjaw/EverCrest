# Unit 1 — Business Logic Model

## Bootstrap Sequence

The game initialization follows a strict ordering. Each step must complete before the next begins.

```
1. index.html loads
   └── Phaser.Game instance created with config:
       - scenes: [BootScene, PreloadScene, MainMenuScene, GameScene, CombatScene]
       - autoStart: BootScene
       - parent: '#game-container'
       - resolution: 1280x720 (scales to viewport)

2. BootScene.create()
   ├── Logger.initialize()
   ├── const gameManager = new GameManager(this.game)
   ├── this.registry.set('gameManager', gameManager)
   ├── Load minimal bootstrap assets:
   │   ├── loading_bar_bg sprite
   │   └── loading_bar_fill sprite
   └── this.scene.start('PreloadScene')

3. PreloadScene.preload()
   ├── Render loading bar (centered, EQ-style)
   ├── Subscribe to 'progress' event to update loading bar
   ├── Load all JSON data:
   │   ├── this.load.json('classes', 'data/classes.json')
   │   ├── this.load.json('zones', 'data/zones.json')
   │   ├── this.load.json('mobs', 'data/mobs.json')
   │   ├── this.load.json('items', 'data/items.json')
   │   ├── this.load.json('spells', 'data/spells.json')
   │   └── this.load.json('loot-tables', 'data/loot-tables.json')
   ├── Load sprite atlases (UI, character, mobs, zone backgrounds)
   ├── Load audio (OGG format):
   │   ├── 5 zone music tracks (loops)
   │   └── 8 SFX (melee_hit, melee_miss, spell_cast, level_up, death, item_equip, ui_click, loot_drop)
   └── Load bitmap font (EQ-style pixel font)

4. PreloadScene.create()
   ├── gameManager.initialize(this.cache)  // DataManager validates all JSON now
   │   └── On validation failure (dev): throw → game halts at error screen
   │   └── On validation warnings (prod): log to Logger, continue
   ├── Check PersistenceSystem.hasSave() → set GameState.uiState.hasSave
   └── this.scene.start('MainMenuScene')

5. MainMenuScene.create()
   ├── Render EverCrest logo (centered top)
   ├── Render server-select table:
   │   └── single row: 'EverCrest Live' [Online]
   ├── Render Play button (label: 'Enter World' if save exists, 'Play EverCrest' if new)
   ├── Render side buttons: Settings, Credits, Quit (Quit closes the tab; web games can't truly quit)
   └── On Play click:
       ├── If save exists: gameManager.loadGame() → start GameScene
       └── If no save: open CharacterCreator overlay → on confirm: gameManager.startNewGame(classId) → start GameScene

6. GameScene.create()
   ├── Lazy-init AudioManager (needs this.sound)
   ├── Lazy-init UIManager (needs DOM canvas mount point)
   ├── Render initial zone background (from GameState.world.activeZoneId)
   ├── Play zone music via AudioManager
   └── Start game tick loops:
       ├── world.tick() every 1000ms
       └── combat.tick() every 6000ms (EQ tick rate)
```

---

## GameManager.initialize() — Service Bootstrap Order

Called once from `PreloadScene.create()` after all JSON has loaded into Phaser's cache.

```typescript
async initialize(cache: Phaser.Cache.CacheManager): Promise<void> {
  // Pure services (no Phaser scene dependency)
  this.gameState  = new GameState();
  this.eventBus   = new EventBus();
  this.dataManager = new DataManager(cache);
  await this.dataManager.validateAllData(); // fail-fast in dev

  this.characterSystem = new CharacterSystem(this.gameState, this.eventBus, this.dataManager);
  this.worldSystem     = new WorldSystem(this.gameState, this.eventBus, this.dataManager);
  this.automationSystem = new AutomationSystem(this.gameState, this.eventBus);
  this.combatEngine    = new CombatEngine(this.gameState, this.eventBus,
                                          this.characterSystem, this.worldSystem, this.automationSystem);
  this.prestigeSystem  = new PrestigeSystem(this.gameState, this.eventBus, this.characterSystem);
  this.persistenceSystem = new PersistenceSystem(this.gameState, this.eventBus);

  // AudioManager + UIManager are lazy-initialized in GameScene.create()
}
```

---

## DataManager Load and Validation Flow

```
1. PreloadScene loads all 6 JSON files into Phaser cache via this.load.json()
2. gameManager.initialize() invokes dataManager.validateAllData()
3. For each JSON file:
   a. Retrieve raw JSON: cache.json.get('classes')
   b. Validate against TypeScript schema using runtime validator:
      - import.meta.env.DEV mode: any validation error → throw with detailed path
      - production mode: invalid entries logged + skipped; valid entries indexed
   c. Index entries by id into typed Map<string, Definition>
4. DataManager exposes typed accessors:
   - getClass(id), getZone(id), getMob(id), getItem(id), getSpell(id), getLootTable(id)
   - getMobsForZone(zoneId), getLootTableForMob(mobId), etc.
5. If any required references are dangling (e.g., mob.lootTableId points to non-existent loot table):
   - Dev mode: throw
   - Prod mode: log warning, treat as empty loot table
```

---

## Audio Cross-fade Logic (2000ms)

AudioManager maintains two music channels: `channelA` and `channelB`. Only one is active at a time.

```
State: { activeChannel: 'A' | 'B', currentTrackKey: string }

playZoneMusic(zoneId):
  newTrackKey = dataManager.getZone(zoneId).musicAssetKey
  if newTrackKey === currentTrackKey: return  // already playing

  fromChannel = activeChannel
  toChannel = activeChannel === 'A' ? 'B' : 'A'

  Start fromChannel volume tween: musicVolume → 0 over 2000ms
  Stop fromChannel after 2000ms

  Set toChannel.key = newTrackKey
  Start toChannel playback at volume 0
  Start toChannel volume tween: 0 → musicVolume over 2000ms

  Update activeChannel = toChannel
  currentTrackKey = newTrackKey

stopMusic(fadeDuration = 2000):
  activeChannel volume tween: current → 0 over fadeDuration
  Stop activeChannel after fadeDuration
```

**Edge cases**:
- If a cross-fade is interrupted by another `playZoneMusic` call: cancel the current tweens, start fresh from current volumes
- If music is muted (`settings.audio.masterMute || settings.audio.musicVolume === 0`): skip playback entirely
- Volume changes during fade: update tween target dynamically

---

## SFX Playback Logic

Triggered by EventBus events. Simple fire-and-forget.

```
constructor:
  eventBus.on(COMBAT_HIT,         () => playSFX(MELEE_HIT))
  eventBus.on(COMBAT_MISS,        () => playSFX(MELEE_MISS))
  eventBus.on(COMBAT_SPELL,       () => playSFX(SPELL_CAST))
  eventBus.on(LEVEL_UP,           () => playSFX(LEVEL_UP))
  eventBus.on(COMBAT_PLAYER_DIED, () => playSFX(DEATH))
  eventBus.on(ITEM_LOOTED,        () => playSFX(LOOT_DROP))
  // Item equip and UI click triggered directly from systems

playSFX(sfxId):
  if settings.audio.masterMute: return
  effectiveVolume = settings.audio.sfxVolume
  phaserSound.play(sfxId, { volume: effectiveVolume })
```

---

## Save Migration Flow (Hybrid Strategy)

```
PersistenceSystem.load():
  raw = localStorage.getItem('evercrest_save')
  if raw is null: return null  // no save

  parsed = JSON.parse(raw)  // catch JSON syntax errors → corruption recovery flow

  // Step 1: Integrity check (SECURITY-13)
  expectedChecksum = parsed.checksum
  computedChecksum = SHA256(JSON.stringify(parsed.state))
  if expectedChecksum !== computedChecksum:
    show CorruptionModal('Save data integrity check failed.')
    → user options: Reset / Export Raw

  // Step 2: Version check
  if parsed.saveVersion === CURRENT_SAVE_VERSION:
    return GameState.fromJSON(parsed.state)

  // Step 3: Migration attempt
  if parsed.saveVersion < CURRENT_SAVE_VERSION:
    try:
      migrated = SaveMigrator.migrate(parsed)  // runs N→N+1 chain
      return GameState.fromJSON(migrated.state)
    catch (e):
      Logger.error('Save migration failed', { error: e })
      show MigrationFailedModal({ error: e.message })
      → user options: Reset / Export Broken Save (for manual recovery)

  // Step 4: Future-version save (newer than this build)
  if parsed.saveVersion > CURRENT_SAVE_VERSION:
    show NewerSaveModal('This save is from a newer version of EverCrest. Please update the game.')
    → user options: Export Save (only)
```

---

## Auto-save Trigger Flow

```
PersistenceSystem.startAutoSave(intervalMs = 30000):
  // Periodic save
  setInterval(() => this.save(), 30000)

  // Event-triggered saves
  eventBus.on(LEVEL_UP,       () => this.save())
  eventBus.on(ZONE_CHANGED,   () => this.save())
  eventBus.on(ITEM_LOOTED,    (event) => {
    if (event.item.rarity === 'rare' || event.item.rarity === 'epic' || event.item.rarity === 'legendary') {
      this.save()
    }
  })
  eventBus.on(PRESTIGE_ASCENDED, () => this.save())
```

---

## Error Handling and Recovery

| Failure Mode | Behavior |
|---|---|
| JSON file missing | Dev: throw; Prod: show error screen "Game data missing — please reload" |
| JSON validation fail | Dev: throw with detailed schema path; Prod: skip invalid entries, log warning |
| localStorage quota exceeded | Show modal: "Cannot save — browser storage full"; offer Export Save |
| localStorage unavailable | Show modal: "Saves disabled in this browser"; game continues but warns on close |
| Audio decode fail | Log warning, mute affected track silently |
| Phaser scene crash | Global error handler catches; show "Game Error" screen with Reload button |
| Unhandled promise rejection | window.onunhandledrejection logs via Logger.error and shows toast notification |
