# EverCrest — Component Method Signatures

**Note**: Detailed business rules (exact formulas, balance values) are defined in Functional Design (Construction phase). This document captures interface contracts and method signatures only.

---

## GameManager

```typescript
class GameManager {
  constructor(game: Phaser.Game)

  // Service access
  getState(): GameState
  getEventBus(): EventBus
  getService<T>(serviceClass: new (...args: any[]) => T): T

  // Lifecycle
  initialize(): Promise<void>    // called after data loads; boots all services in order
  shutdown(): void               // cleanup on game close
}
```

---

## GameState

```typescript
class GameState {
  character: CharacterState
  inventory: InventoryState
  combat: CombatState
  world: WorldState
  prestige: PrestigeState
  automation: AutomationState
  settings: SettingsState
  uiLayout: UILayoutState

  readonly saveVersion: number   // schema version for migration

  toJSON(): SerializedGameState
  static fromJSON(data: SerializedGameState): GameState
}
```

---

## EventBus

```typescript
class EventBus extends Phaser.Events.EventEmitter {
  emit(event: GameEvent, ...args: any[]): boolean
  on(event: GameEvent, fn: Function, context?: any): this
  off(event: GameEvent, fn: Function, context?: any): this
  once(event: GameEvent, fn: Function, context?: any): this
}

// All event names defined as enum:
enum GameEvent {
  COMBAT_HIT         = 'combat:hit',
  COMBAT_MISS        = 'combat:miss',
  COMBAT_SPELL       = 'combat:spell',
  COMBAT_MOB_DIED    = 'combat:mobDied',
  COMBAT_PLAYER_DIED = 'combat:playerDied',
  XP_GAINED          = 'character:xpGained',
  LEVEL_UP           = 'character:levelUp',
  ITEM_LOOTED        = 'world:itemLooted',
  ZONE_CHANGED       = 'world:zoneChanged',
  BUFF_APPLIED       = 'combat:buffApplied',
  BUFF_EXPIRED       = 'combat:buffExpired',
  SAVE_COMPLETED     = 'persistence:saveCompleted',
  PRESTIGE_ASCENDED  = 'prestige:ascended',
  AUTOMATION_TICK    = 'automation:tick',
  // ...additional events defined as system grows
}
```

---

## DataManager

```typescript
class DataManager {
  constructor(phaserCache: Phaser.Cache.CacheManager)

  getMobDefinition(id: string): MobDefinition
  getItemDefinition(id: string): ItemDefinition
  getZoneDefinition(id: string): ZoneDefinition
  getClassDefinition(classId: CharacterClassId): ClassDefinition
  getSpellDefinition(id: string): SpellDefinition
  getAllZones(): ZoneDefinition[]
  getAllClasses(): ClassDefinition[]
  getMobsForZone(zoneId: string): MobDefinition[]
  getLootTableForMob(mobId: string): LootTable
}
```

---

## CharacterSystem

```typescript
class CharacterSystem {
  constructor(state: GameState, events: EventBus, data: DataManager)

  // Initialization
  initNewCharacter(classId: CharacterClassId): void
  loadCharacter(saved: CharacterState): void

  // Stats
  getBaseStat(stat: CharacterStat): number
  getDerivedStat(stat: DerivedStat): number    // HP, MP, AC, ATK, haste%, etc.
  recalculateDerivedStats(): void              // called after equip/level/buff change

  // Equipment
  equip(itemId: string, slot: EquipmentSlot): EquipResult
  unequip(slot: EquipmentSlot): ItemDefinition | null
  getEquippedItem(slot: EquipmentSlot): ItemDefinition | null

  // Spells and Skills
  getAvailableSpells(): SpellDefinition[]
  memorizeSpell(spellId: string, slot: number): void   // slot 0–8
  unmemorizeSpell(slot: number): void
  getMemorizedSpell(slot: number): SpellDefinition | null

  // Leveling
  addExperience(amount: number): LevelUpResult | null
  getCurrentLevel(): number
  getExperienceToNextLevel(): number
  applyDeathPenalty(): void                            // adds XP debt
  reduceDebtOnKill(xpGained: number): number           // returns adjusted XP after debt reduction

  // Queries for CombatEngine
  getAttackRating(): number
  getArmorClass(): number
  getCurrentHP(): number
  getCurrentMP(): number
  modifyHP(delta: number): void                        // negative = damage, positive = heal
  modifyMP(delta: number): void
}
```

---

## WorldSystem

```typescript
class WorldSystem {
  constructor(state: GameState, events: EventBus, data: DataManager)

  // Zone Management
  getActiveZone(): ZoneDefinition
  canTravelTo(zoneId: string): boolean
  travelTo(zoneId: string): void              // emits ZONE_CHANGED; triggers mob respawn

  // Mob Management
  getActiveMobs(): MobInstance[]
  spawnMob(mobDefId: string): MobInstance
  getMobInstance(instanceId: string): MobInstance | null
  updateMobHP(instanceId: string, delta: number): void
  despawnMob(instanceId: string): void

  // Loot
  rollLoot(mobInstance: MobInstance): ItemInstance[]    // rolls loot table, returns dropped items
  addLootToInventory(items: ItemInstance[]): void
  tick(): void                                          // called each second; handles respawn timers
}
```

---

## CombatEngine

```typescript
class CombatEngine {
  constructor(
    state: GameState,
    events: EventBus,
    character: CharacterSystem,
    world: WorldSystem,
    automation: AutomationSystem
  )

  // Lifecycle
  startCombat(targetInstanceId: string): void
  endCombat(): void
  isInCombat(): boolean

  // Tick (called every 6 seconds by game loop)
  tick(): void

  // Active-phase actions (called by UI or AutomationSystem)
  meleeAttack(): AttackResult
  castSpell(spellSlot: number): SpellResult
  rest(): void                                 // sit to regenerate HP/MP faster

  // Calculations (public for PBT access)
  calculateHitChance(attackerATK: number, defenderAC: number, levelDiff: number): number
  calculateMeleeDamage(attackerATK: number, defenderAC: number): DamageRange
  calculateSpellDamage(spell: SpellDefinition, casterStats: CharacterState): DamageRange
  calculateXPReward(mobLevel: number, playerLevel: number, baseXP: number): number
}
```

---

## AutomationSystem

```typescript
class AutomationSystem {
  constructor(state: GameState, events: EventBus)

  // AP Management
  getAutomationPoints(): number
  addAutomationPoints(amount: number): void
  purchaseAbility(abilityId: AutomationAbilityId): PurchaseResult

  // Ability Queries
  isUnlocked(abilityId: AutomationAbilityId): boolean
  getUnlockedAbilities(): AutomationAbility[]
  getAbilityTree(): AutomationAbilityTree

  // Automation Execution (called by CombatEngine each tick in idle mode)
  runAutomationTick(combatContext: CombatContext): AutomationAction[]
}

enum AutomationAbilityId {
  AUTO_ATTACK   = 'auto_attack',
  AUTO_PULL     = 'auto_pull',
  AUTO_REST     = 'auto_rest',
  AUTO_LOOT     = 'auto_loot',
  CAMP_SCRIPT   = 'camp_script',
  AUTO_SELL     = 'auto_sell',
}
```

---

## UIManager

```typescript
class UIManager {
  constructor(state: GameState, events: EventBus, canvasContainer: HTMLElement)

  // Lifecycle
  initialize(): void        // creates overlay div, instantiates all panels, subscribes to events
  destroy(): void

  // Panel Access
  getPanel<T extends Panel>(panelClass: new (...args: any[]) => T): T
  showPanel(panelClass: new (...args: any[]) => Panel): void
  hidePanel(panelClass: new (...args: any[]) => Panel): void
  bringToFront(panel: Panel): void

  // Layout
  saveLayout(): void        // persists all panel positions/sizes to GameState.uiLayout
  loadLayout(): void        // restores panel positions/sizes from GameState.uiLayout
  resetLayout(): void       // resets to EQ default layout
}
```

---

## Panel (base class)

```typescript
abstract class Panel {
  constructor(id: string, title: string, container: HTMLElement)

  // Abstract — subclasses implement
  abstract render(state: GameState): void

  // Drag / Resize / Minimize / Close
  setPosition(x: number, y: number): void
  setSize(width: number, height: number): void
  getLayoutState(): PanelLayoutState
  applyLayoutState(layout: PanelLayoutState): void
  show(): void
  hide(): void
  minimize(): void
  restore(): void
  isVisible(): boolean
  isMinimized(): boolean
}
```

---

## PersistenceSystem

```typescript
class PersistenceSystem {
  constructor(state: GameState, events: EventBus)

  // Save / Load
  save(): void                                    // writes to localStorage
  load(): GameState | null                        // returns null if no save found
  hasSave(): boolean

  // Export / Import
  exportSave(): void                              // triggers file download
  importSave(file: File): Promise<ImportResult>   // reads file, validates, migrates, loads

  // Auto-save
  startAutoSave(intervalMs?: number): void        // default 30,000ms
  stopAutoSave(): void
}
```

---

## AudioManager

```typescript
class AudioManager {
  constructor(phaserSoundManager: Phaser.Sound.BaseSoundManager, state: GameState)

  // Music
  playZoneMusic(zoneId: string): void      // cross-fade to zone track
  stopMusic(fadeDuration?: number): void

  // SFX
  playSFX(sfxId: SFXId): void

  // Volume / Mute
  setMusicVolume(volume: number): void     // 0.0–1.0; persisted to GameState.settings
  setSFXVolume(volume: number): void
  setMasterMute(muted: boolean): void

  // Sync with state (called on settings panel changes)
  applySettings(settings: SettingsState): void
}

enum SFXId {
  MELEE_HIT      = 'sfx_melee_hit',
  MELEE_MISS     = 'sfx_melee_miss',
  SPELL_CAST     = 'sfx_spell_cast',
  LEVEL_UP       = 'sfx_level_up',
  DEATH          = 'sfx_death',
  ITEM_EQUIP     = 'sfx_item_equip',
  UI_CLICK       = 'sfx_ui_click',
  LOOT_DROP      = 'sfx_loot_drop',
}
```

---

## PrestigeSystem

```typescript
class PrestigeSystem {
  constructor(state: GameState, events: EventBus, character: CharacterSystem)

  // Prestige State
  canAscend(): boolean                          // true only if Plane of Time boss defeated
  ascend(): AscensionResult                     // increments count, unlocks Planar track
  getAscensionCount(): number
  getPlanarTier(): number                       // tier = ascensionCount; affects Marks multiplier

  // Planar Levels
  getPlanarLevel(): number
  addPlanarXP(amount: number): PlanarLevelUpResult | null
  getPlanarLevelBonuses(level: number): StatBonus[]

  // Marks of Ro
  getMarksOfRo(): number
  addMarksOfRo(amount: number): void
  spendMarksOfRo(amount: number, upgradeId: string): SpendResult
  getAvailablePlanarUpgrades(): PlanarUpgrade[]
}
```
