# Unit 4 — Logical Components

## Component: CombatEngine

**Location**: `src/systems/combat/CombatEngine.ts`

```typescript
export class CombatEngine extends ServiceBase {
  private intervalHandle: number | null = null;
  private paused = false;
  private automation: AutomationSystem | null = null;
  private mobLastSwingAt = new Map<string, number>();
  private currentTelemetry: PartialCombatTelemetryEntry | null = null;
  private telemetry: CombatTelemetry;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
    private readonly characterSystem: CharacterSystem,
    private readonly worldSystem: WorldSystem,
    private readonly random: () => number = Math.random,
  ) {
    super(eventBus);
    this.telemetry = new CombatTelemetry();
    // Subscribe to engagement signals
    this.subscribe(GameEvent.MOB_ENGAGED_PLAYER, ({ mobInstanceId }) => {
      if (this.isInCombat()) return;     // Layer 3 arbiter (WO-08)
      this.startCombat(mobInstanceId);
    });
    this.subscribe(GameEvent.ZONE_CHANGED, () => {
      if (this.isInCombat()) this.endCombat('fled');
      this.hardReset();                  // NFR-U4-ARCH-04
    });
    this.subscribe(GameEvent.COMBAT_PLAYER_DIED, () => {
      this.endCombat('player_died');
      this.eventBus.emit(GameEvent.SHOW_DEATH_MODAL, { debtAdded: 0 });   // populated by CharacterSystem
    });
  }

  // === Lifecycle ===
  startTick(): void;
  stopTick(): void;
  pause(): void;
  resume(): void;
  isPaused(): boolean;
  isInCombat(): boolean;
  setAutomation(automation: AutomationSystem): void;

  // === Combat control ===
  startCombat(mobInstanceId: string): void;
  endCombat(reason: 'killed' | 'fled' | 'player_died'): void;
  meleeAttack(): Result;            // explicit player action; usually handled by tick
  castSpell(slotIndex: number): Result;

  // === Tick orchestration (Pattern CO-01) ===
  private combatTick(): void;
  private completeSpellCast(): void;
  private resolveMeleeSwing(): void;
  private resolveMobAttacksIfDue(): void;

  // === Helpers ===
  private getWeaponDelayMs(): number;
  private hardReset(): void;

  // === Disposal ===
  protected override onDispose(): void;
}
```

---

## Component: AutomationSystem

**Location**: `src/systems/combat/AutomationSystem.ts`

```typescript
export class AutomationSystem extends ServiceBase {
  private combat: CombatEngine | null = null;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
    private readonly characterSystem: CharacterSystem,
  ) {
    super(eventBus);
    this.subscribe(GameEvent.XP_GAINED, ({ amount, source }) => {
      if (source !== 'progression') return;
      const apEarned = apFromXP(amount);     // imported from Formulas.ts
      if (apEarned > 0) this.earnAP(apEarned);
    });
    this.ensureAutomationState();
  }

  setCombatEngine(engine: CombatEngine): void;

  // === Public API (UI / CombatEngine call into these) ===
  getApBalance(): number;
  getUnlockedAbilities(): readonly AutomationAbilityId[];
  isAbilityUnlocked(abilityId: AutomationAbilityId): boolean;
  isCampScriptActive(): boolean;
  purchaseAbility(abilityId: AutomationAbilityId): Result;
  toggleCampScript(): Result;
  runAutomationTick(ctx: AutomationContext): void;

  // === Internal ===
  private earnAP(amount: number): void;
  private ensureAutomationState(): void;

  // === Disposal ===
  protected override onDispose(): void;
}

export interface AutomationContext {
  inCombat: boolean;
  currentTargetId: string | null;
}
```

---

## Component: Formulas (Pure Functions)

**Location**: `src/systems/combat/Formulas.ts`

```typescript
// COMBAT-01
export function calculatePlayerHitChance(attackerSkill: number, defenderAC: number): number;

// COMBAT-02
export function calculateMeleeDamage(
  weaponDef: ItemDefinition | null,
  attackerStr: number,
  weaponSkill: number,
  random: () => number,
): number;

// COMBAT-03
export function calculateSpellDamage(
  spell: SpellDefinition,
  primaryStatValue: number,
  characterLevel: number,
  random: () => number,
): number;

// COMBAT-04
export function calculateHeal(
  spell: SpellDefinition,
  primaryStatValue: number,
  random: () => number,
): number;

// COMBAT-05 (used by both CombatEngine and WorldSystem per Pattern CO-10)
export function calculateXPReward(mobLevel: number, playerLevel: number, baseXP: number): number;

// COMBAT-06
export function calculateMobHitChance(mobLevel: number, playerAC: number): number;

// COMBAT-10
export function apFromXP(xpAmount: number): number;
```

All functions are pure (no side effects, deterministic given inputs + RNG). PBT-friendly.

---

## Component: CombatTelemetry

**Location**: `src/systems/combat/CombatTelemetry.ts`

```typescript
export interface CombatTelemetryEntry {
  mobDefId: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  endReason: 'killed' | 'fled' | 'player_died';
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  hitsMissed: number;
  spellsCast: number;
}

export class CombatTelemetry {
  private buffer: CombatTelemetryEntry[] = [];
  private readonly maxSize = 100;

  push(entry: CombatTelemetryEntry): void;
  getRecent(): readonly CombatTelemetryEntry[];
  clear(): void;
  get size(): number;
}
```

---

## Component: CombatScene

**Location**: `src/scenes/CombatScene.ts`

```typescript
export class CombatScene extends Phaser.Scene {
  constructor() {
    super({ key: 'CombatScene' });
  }

  create(): void {
    const gameManager = this.registry.get('gameManager') as GameManager;
    const eventBus = gameManager.eventBus;

    // Visual effects
    eventBus.on(GameEvent.DAMAGE_DEALT, this.showDamageNumber, this);
    eventBus.on(GameEvent.COMBAT_MISS, this.showMissText, this);
    eventBus.on(GameEvent.COMBAT_SPELL, this.showSpellEffect, this);
    eventBus.on(GameEvent.COMBAT_ENDED, this.cleanup, this);

    // Action bar (Q12 = B from FD: visuals + UI)
    // Rendered as Phaser GameObjects (not DOM) since CombatScene's job is in-canvas UI.
    // Action bar shows 9 memorized spell slot buttons.
    this.renderActionBar();
  }

  private showDamageNumber(event: DamageEvent): void;
  private showMissText(event): void;
  private showSpellEffect(event): void;
  private renderActionBar(): void;
  private cleanup(): void;
}
```

CombatScene is **on-demand** (Q10 = B): launched on `COMBAT_STARTED`, stopped on `COMBAT_ENDED`. The launch/stop happens from `GameScene` once it lands in Unit 5; for Unit 4 standalone, CombatScene is registered in the Phaser config but only manually testable.

---

## Component: New GameEvent Extensions

```typescript
// Added to GameEvent enum (Unit 4):
SPELL_CAST_STARTED = 'combat:spellCastStarted',
SPELL_CAST_COMPLETED = 'combat:spellCastCompleted',
COMBAT_STARTED = 'combat:started',
COMBAT_ENDED = 'combat:ended',
DAMAGE_DEALT = 'combat:damageDealt',
AUTOMATION_ABILITY_PURCHASED = 'automation:abilityPurchased',
CAMP_SCRIPT_TOGGLED = 'automation:campScriptToggled',
SHOW_DEATH_MODAL = 'ui:showDeathModal',
```

Payloads added to `GameEventMap` in `src/core/GameEvents.ts`.

---

## Component: Domain Type Files

- `src/data/types/CombatState.ts` — CombatState + ActiveCast
- `src/data/types/AutomationState.ts` — AutomationState + AutomationAbilityId enum + AutomationAbilityDefinition
- `src/data/types/DamageEvent.ts`
- `src/data/types/index.ts` — barrel updates

---

## Component: AutomationAbilities Data Layer

- `public/data/automation-abilities.json` — 6 ability entries (COMBAT-11 table)
- `src/data/schemas/AutomationAbilities.schema.ts` — Zod schema
- `src/data/DataManager.ts` — `getAutomationAbilities()` accessor
- `src/scenes/PreloadScene.ts` — load `automation-abilities.json`

---

## Component: GameManager Wiring

```typescript
// In GameManager.initialize():
this.characterSystem = new CharacterSystem(...);
this.worldSystem = new WorldSystem(...);
this.combatEngine = new CombatEngine(
  this.eventBus, this.gameState, this.dataManager,
  this.characterSystem, this.worldSystem,
);
this.automationSystem = new AutomationSystem(
  this.eventBus, this.gameState, this.dataManager, this.characterSystem,
);
// Bidirectional setter wiring (Pattern CO-07)
this.combatEngine.setAutomation(this.automationSystem);
this.automationSystem.setCombatEngine(this.combatEngine);
// WorldSystem ↔ CombatEngine link
this.worldSystem.setCombatEngine(this.combatEngine);
```

`startWorld()` is updated to also call `combatEngine.startTick()`. `stopWorld()` calls `combatEngine.stopTick()`.

---

## Component: Updated WorldSystem.handleMobDeath

```typescript
// In src/systems/world/WorldSystem.ts (modification):
import { calculateXPReward } from '@/systems/combat/Formulas';

private handleMobDeath(inst: MobInstance): MobInstance {
  const mobDef = this.data.getMob(inst.mobDefId);
  if (!mobDef) { this.despawnMob(inst.id, 'killed'); return inst; }

  const drop = this.rollLoot(mobDef.lootTableId);
  this.deliverLoot(inst, drop);

  const playerLevel = this.characterSystem.getCurrentLevel();
  const xp = calculateXPReward(mobDef.level, playerLevel, mobDef.xpReward);   // ← Pattern CO-10
  this.characterSystem.addExperience(xp);

  this.triggerAssists(inst);
  this.eventBus.emit(GameEvent.COMBAT_MOB_DIED, { mobInstanceId: inst.id, mobId: mobDef.id, xpAwarded: xp });
  this.despawnMob(inst.id, 'killed');
  return inst;
}
```

---

## Component: Death Modal Wiring (Temporary, replaced in Unit 5)

```typescript
// In src/boot/main.ts (added in Unit 4; removed when Unit 5 ships):
eventBus.on(GameEvent.SHOW_DEATH_MODAL, () => {
  const gameManager = phaserGame.registry.get('gameManager') as GameManager;
  gameManager.combatEngine?.pause();

  const safetyTimer = window.setTimeout(() => {
    gameManager.combatEngine?.resume();
    GameErrorOverlay.hide();
  }, 10_000);

  GameErrorOverlay.show({
    message: 'You have died.',
    actions: [{ label: 'Respawn', onClick: () => {
      clearTimeout(safetyTimer);
      GameErrorOverlay.hide();
      gameManager.characterSystem?.respawn();
      gameManager.combatEngine?.resume();
    }}],
  });
});
```

---

## Files Added (Unit 4 Code Generation)

### Source
- `src/systems/combat/CombatEngine.ts`
- `src/systems/combat/AutomationSystem.ts`
- `src/systems/combat/Formulas.ts`
- `src/systems/combat/CombatTelemetry.ts`
- `src/scenes/CombatScene.ts`
- `src/data/types/CombatState.ts`
- `src/data/types/AutomationState.ts`
- `src/data/types/DamageEvent.ts`
- `src/data/schemas/AutomationAbilities.schema.ts`
- `public/data/automation-abilities.json`

### Tests
- `tests/unit/systems/combat/Formulas.test.ts`
- `tests/unit/systems/combat/CombatTelemetry.test.ts`
- `tests/unit/systems/combat/AutomationSystem.test.ts`
- `tests/unit/systems/combat/CombatEngine.lifecycle.test.ts`
- `tests/unit/systems/combat/CombatEngine.swing.test.ts`
- `tests/unit/systems/combat/CombatEngine.spell.test.ts`
- `tests/pbt/CombatFormulas.pbt.test.ts` (500 runs)
- `tests/pbt/BuffRefresh.pbt.test.ts` (100 runs)
- `tests/pbt/AutomationGuards.pbt.test.ts` (100 runs)
- `tests/perf/combat-tick.bench.ts`

## Files Modified

- `src/core/GameEvents.ts` — 8 new events
- `src/data/types/SaveData.ts` — typed combat + automation slices
- `src/data/types/index.ts` — barrel
- `src/data/DataManager.ts` — `getAutomationAbilities()`
- `src/scenes/PreloadScene.ts` — load `automation-abilities.json`
- `src/boot/GameManager.ts` — instantiate + wire CombatEngine + AutomationSystem
- `src/boot/main.ts` — temporary death modal subscriber
- `src/systems/world/WorldSystem.ts` — `handleMobDeath` uses `calculateXPReward`
