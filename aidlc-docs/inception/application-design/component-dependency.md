# EverCrest — Component Dependency Matrix

## Dependency Matrix

| Component | GameState | EventBus | DataManager | CharacterSystem | WorldSystem | CombatEngine | AutomationSystem | PrestigeSystem | PersistenceSystem | AudioManager | UIManager |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **GameManager** | creates | creates | creates | creates | creates | creates | creates | creates | creates | creates | creates |
| **DataManager** | — | — | — | — | — | — | — | — | — | — | — |
| **CharacterSystem** | reads/writes | emits | reads | — | — | — | — | — | — | — | — |
| **WorldSystem** | reads/writes | emits | reads | — | — | — | — | — | — | — | — |
| **CombatEngine** | reads/writes | emits | — | calls | calls | — | calls | — | — | — | — |
| **AutomationSystem** | reads/writes | emits/listens | — | — | — | — | — | — | — | — | — |
| **PrestigeSystem** | reads/writes | emits/listens | — | reads | — | — | — | — | — | — | — |
| **PersistenceSystem** | reads/writes | listens | — | — | — | — | — | — | — | — | — |
| **AudioManager** | reads (settings) | listens | — | — | — | — | — | — | — | — | — |
| **UIManager** | reads | listens | — | — | — | — | — | — | — | — | — |
| **BootScene** | — | — | — | — | — | — | — | — | — | — | — |
| **PreloadScene** | — | — | initializes | — | — | — | — | — | — | — | — |
| **MainMenuScene** | reads | — | — | — | — | — | — | — | calls | — | — |
| **GameScene** | — | listens | — | — | calls tick | calls tick | — | — | — | initializes | initializes |
| **CombatScene** | — | listens | — | — | — | — | — | — | — | — | — |

---

## Dependency Graph (Text)

```
                           GameManager
                                |
           +--------------------+--------------------+
           |                    |                    |
       GameState            EventBus            DataManager
           |                    |                    |
           +--------+-----------+--------+-----------+
           |        |           |        |
    CharacterSystem  WorldSystem |   (all services subscribe)
           |        |           |
           +--------+           |
                    |           |
               CombatEngine ----+
                    |
            AutomationSystem
                    |
             PrestigeSystem
                    |
           PersistenceSystem
           AudioManager (lazy init in GameScene)
           UIManager    (lazy init in GameScene)

Phaser Scenes (access services via registry):
  BootScene     → creates GameManager
  PreloadScene  → triggers GameManager.initialize()
  MainMenuScene → calls PersistenceSystem
  GameScene     → drives WorldSystem.tick(), CombatEngine.tick(); inits AudioManager + UIManager
  CombatScene   → passive EventBus listener (visual effects only)
```

---

## Communication Patterns

### Pattern 1: Direct Method Call
Used when: one service needs a result from another synchronously.

```
CombatEngine → CharacterSystem.getAttackRating()
CombatEngine → CharacterSystem.getArmorClass()
CombatEngine → CharacterSystem.modifyHP(delta)
CombatEngine → WorldSystem.getActiveMobs()
CombatEngine → WorldSystem.despawnMob(id)
```

### Pattern 2: EventBus Notification
Used when: a service mutates state and other components need to react.

```
CharacterSystem mutates GameState.character.level
  → emits EventBus.emit(LEVEL_UP, { oldLevel, newLevel })
    → UIManager.CharacterSheetPanel.render()
    → AudioManager.playSFX(LEVEL_UP)
    → AutomationSystem checks for AP milestone
    → PersistenceSystem triggers auto-save
```

### Pattern 3: GameState Direct Read
Used when: UI panels need data to render (read-only, no side effects).

```
CharacterSheetPanel.render(state):
  → reads state.character.stats
  → reads state.inventory.equipment
  → updates DOM without going through any service
```

### Pattern 4: Scene-to-Service via Registry
Used when: Phaser scenes need to interact with services.

```typescript
// In GameScene.update():
const gm = this.registry.get('gameManager') as GameManager;
gm.getService(CombatEngine).tick();
gm.getService(WorldSystem).tick();
```

---

## Data Flow: Combat Tick

```
GameScene.update() [every 6,000ms]
  → CombatEngine.tick()
      → AutomationSystem.runAutomationTick() [if idle mode]
          → returns AutomationAction[]
      → CharacterSystem.getAttackRating() / getArmorClass()
      → CombatEngine.calculateHitChance() [pure function]
      → CombatEngine.calculateMeleeDamage() [pure function]
      → WorldSystem.updateMobHP(instanceId, -damage)
      → CharacterSystem.modifyHP(-mobDamage)
      → EventBus.emit(COMBAT_HIT, { attacker, target, damage })
          → CombatLogPanel.render()
          → CombatScene (visual FX)
          → AudioManager.playSFX(MELEE_HIT)

      [if mob HP <= 0]:
      → WorldSystem.despawnMob(instanceId)
      → WorldSystem.rollLoot(mobInstance) → items[]
      → CharacterSystem.addExperience(xpReward)
          → [if level up]: EventBus.emit(LEVEL_UP)
      → EventBus.emit(COMBAT_MOB_DIED, { mob, xp, loot })
```

---

## Data Flow: Save

```
PersistenceSystem.save()
  → GameState.toJSON() → SerializedGameState
  → hash = SHA256(JSON.stringify(serialized))
  → localStorage.setItem('evercrest_save_v3', JSON.stringify({ ...serialized, checksum: hash }))
  → EventBus.emit(SAVE_COMPLETED)
      → UIManager shows save indicator flash
```

---

## Data Flow: Zone Travel

```
UIManager (MiniMapPanel click) or WorldSystem (auto-travel)
  → WorldSystem.travelTo(zoneId)
      → validates canTravelTo(zoneId)
      → writes GameState.world.activeZoneId
      → despawns all current mob instances
      → starts spawn timer for new zone mobs
      → EventBus.emit(ZONE_CHANGED, { fromZoneId, toZoneId })
          → GameScene swaps background sprites
          → AudioManager.playZoneMusic(toZoneId)
          → MiniMapPanel.render()
          → CombatLogPanel logs "You have entered [Zone Name]"
          → PersistenceSystem auto-save triggered
```

---

## Circular Dependency Prevention

- `CombatEngine` takes `AutomationSystem` via setter injection (not constructor) to break the potential circular init chain
- `UIManager` and `AudioManager` are initialized lazily in `GameScene.create()`, not during `GameManager.initialize()`, avoiding a Phaser-context dependency at boot time
- All Panel classes read state directly from `GameState` — they do NOT hold references to domain services, preventing UI↔service circular dependencies
