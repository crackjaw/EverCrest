# Unit 4 — NFR Design Patterns

## Inherited from Units 1-3

All earlier patterns apply: ServiceBase + IDisposable, EventBus subscription tracking, IdGenerator, Logger, Result types, pluggable RNG.

---

## Pattern CO-01: Tick Sub-Operation Order (Q1 = A)

Player-favored ordering each tick:

```typescript
combatTick(): void {
  if (this.paused) return;                  // Q7 = A: pause check at start
  if (!this.combatState.inCombat) {
    this.runAutomationTickIfIdle();         // automation can engage targets while idle
    return;
  }
  const now = Date.now();

  // 1. Spell cast completion (player resolves any in-flight cast)
  try {
    if (this.combatState.activeCast && this.combatState.activeCast.completesAt <= now) {
      this.completeSpellCast();
    }
  } catch (err) { Logger.error('Spell cast resolution failed', { error: String(err) }); }

  // 2. Automation action (auto-cast, auto-pull, etc.)
  try {
    if (this.automation.isCampScriptActive()) {
      this.automation.runAutomationTick({ /* context */ });
    }
  } catch (err) { Logger.error('Automation tick failed', { error: String(err) }); }

  // 3. Player swing
  try {
    if (!this.combatState.activeCast && now >= this.combatState.nextSwingAt) {
      this.resolveMeleeSwing();
      this.combatState.nextSwingAt = now + this.getWeaponDelayMs();
    }
  } catch (err) { Logger.error('Player swing failed', { error: String(err) }); }

  // 4. Mob attack
  try {
    this.resolveMobAttacksIfDue();
  } catch (err) { Logger.error('Mob attack failed', { error: String(err) }); }
}
```

The player resolves their action before the mob — slight advantage to the player, especially when mob and player happen to come due on the same tick.

---

## Pattern CO-02: Pause Semantics (Q7 = A)

```typescript
private paused = false;

pause(): void {
  this.paused = true;
}

resume(): void {
  this.paused = false;
}

isPaused(): boolean {
  return this.paused;
}
```

- `pause()` is idempotent
- In-flight ticks complete; subsequent ticks are skipped at the entry check
- Active swing/cast timers are absolute epoch values — they freeze in effect during pause and resume from where the wall clock left them (acceptable v1.0 — see Pattern CO-03 below for the implication)

---

## Pattern CO-03: Pause Effect on Timing

During a pause, wall-clock time advances but no swings/casts fire. When `resume()` is called:
- If `nextSwingAt < Date.now()` (overdue): the next tick triggers an immediate swing (catch-up)
- If `activeCast.completesAt < Date.now()` (overdue): the next tick completes the cast immediately

**Edge case**: a long pause (e.g., 30 seconds while death modal is up — though Q9 from NFR Reqs caps this at 10s via safety auto-resume) could result in multiple swings firing in the first tick after resume. CombatEngine's tick logic only fires ONE swing per tick (guarded by the `nextSwingAt` reassignment), so the catch-up is throttled naturally.

---

## Pattern CO-04: Event Compatibility (Q2 = A)

Existing events stay untouched. A new richer event is added:

```typescript
// Existing (unchanged from Unit 1):
COMBAT_HIT: { attackerId, targetId, damage }
COMBAT_MISS: { attackerId, targetId }
COMBAT_SPELL: { casterId, spellId, targetId? }

// New (Unit 4):
DAMAGE_DEALT: {
  attackerId: string;
  targetId: string;
  damage: number;
  source: 'melee' | 'spell' | 'proc' | 'recurring';
  damageType: 'physical' | 'fire' | 'cold' | 'magic' | 'poison' | 'disease';
  isCrit?: boolean;
}
```

CombatEngine emits BOTH `COMBAT_HIT` (for backward compatibility / UI panels) AND `DAMAGE_DEALT` (for telemetry + future advanced UI). Subscribers can choose which to consume.

Adds to `GameEvent` enum + `GameEventMap`.

---

## Pattern CO-05: Visual Effects — Create + GC (Q3 = B)

CombatScene creates Phaser game objects on event arrival and uses tween `onComplete` callbacks to destroy them:

```typescript
// In CombatScene:
this.eventBus.on(GameEvent.COMBAT_HIT, ({ damage, targetId }) => {
  const sprite = this.add.sprite(x, y, 'hit_spark');
  this.tweens.add({
    targets: sprite,
    alpha: 0,
    y: y - 40,
    duration: 600,
    onComplete: () => sprite.destroy(),
  });
});
```

**Why not pooled (Pattern A)**:
- v1.0 effect frequency is low (1-2 per second worst case)
- Phaser's GC handles short-lived sprites well
- Avoiding the complexity of pool management

If perf becomes a concern (NFR-U4-PERF-02), revisit pool pattern.

---

## Pattern CO-06: Damage Number Floating Stack (Q8 = A)

Each damage number floats up from the target with a slight x-offset to prevent overlap:

```typescript
private showDamageNumber(targetX: number, targetY: number, damage: number, color: string): void {
  const offsetX = (Math.random() - 0.5) * 60;  // ±30px horizontal jitter
  const text = this.add.text(targetX + offsetX, targetY - 20, String(damage), {
    fontFamily: 'monospace',
    fontSize: '20px',
    color,
  });
  this.tweens.add({
    targets: text,
    y: text.y - 50,
    alpha: 0,
    duration: 1000,
    onComplete: () => text.destroy(),
  });
}
```

Color encoding (a Unit 5 / future-UX nicety):
- Player damage to mob: white `#ffffff`
- Mob damage to player: red `#d44a17`
- Healing: green `#65d44a`
- Critical (future): yellow with bigger font

---

## Pattern CO-07: AutomationSystem Bidirectional Coupling (Q4 = B)

Both services hold mutual references, set via setters after construction:

```typescript
class CombatEngine {
  private automation: AutomationSystem | null = null;
  setAutomation(automation: AutomationSystem): void {
    this.automation = automation;
  }
}

class AutomationSystem {
  private combat: CombatEngine | null = null;
  setCombatEngine(engine: CombatEngine): void {
    this.combat = engine;
  }
}

// In GameManager.initialize():
this.combatEngine = new CombatEngine(...);
this.automationSystem = new AutomationSystem(...);
this.combatEngine.setAutomation(this.automationSystem);
this.automationSystem.setCombatEngine(this.combatEngine);
```

**Why bidirectional**:
- CombatEngine calls `automation.runAutomationTick(context)` each tick
- AutomationSystem needs to call `combat.castSpell()`, `combat.startCombat()`, etc. to execute its actions
- Both are long-lived, so the cycle is fine — no GC issue

---

## Pattern CO-08: Death Modal Decoupling (Q5 = B)

CombatEngine emits an event; the modal is rendered by UIManager (Unit 5):

```typescript
// New GameEvent (added in Unit 4):
SHOW_DEATH_MODAL = 'ui:showDeathModal'

// Payload
{ killedByMobId?: string; debtAdded: number }
```

For Unit 4 standalone (before Unit 5 lands), a temporary subscriber in `main.ts` calls `GameErrorOverlay` with death-specific labels. To be replaced by `UIManager` in Unit 5.

```typescript
// Temporary (main.ts), removed in Unit 5:
eventBus.on(GameEvent.SHOW_DEATH_MODAL, ({ debtAdded }) => {
  combatEngine.pause();
  GameErrorOverlay.show({
    message: `You have died. XP debt: ${debtAdded.toLocaleString()}.`,
    actions: [{ label: 'Respawn', onClick: () => {
      GameErrorOverlay.hide();
      characterSystem.respawn();
      combatEngine.resume();
    }}],
  });
});
```

The 10-second safety auto-resume (NFR-U4-RESIL-03) is also wired here as a `setTimeout` that fires `combatEngine.resume()`.

---

## Pattern CO-09: Telemetry FIFO Ring (Q6 = A)

Mirrors the Logger ring buffer from Unit 1:

```typescript
class CombatTelemetry {
  private buffer: CombatTelemetryEntry[] = [];
  private readonly maxSize = 100;

  push(entry: CombatTelemetryEntry): void {
    this.buffer.push(entry);
    if (this.buffer.length > this.maxSize) {
      this.buffer.shift();   // FIFO
    }
  }

  getRecent(): readonly CombatTelemetryEntry[] {
    return [...this.buffer];
  }

  clear(): void {
    this.buffer = [];
  }
}
```

`CombatEngine` tracks an in-progress entry from `startCombat` → `endCombat`; pushes the completed entry to the buffer on combat end.

---

## Pattern CO-10: XP Reward as Pure Utility (Q9 = B)

`calculateXPReward` lives in `src/systems/combat/Formulas.ts` as a pure exported function. Both CombatEngine and WorldSystem import it directly — no setter-injection dependency required for this specific call path.

```typescript
// src/systems/combat/Formulas.ts
export function calculateXPReward(mobLevel: number, playerLevel: number, baseXP: number): number {
  const diff = mobLevel - playerLevel;
  const rawMultiplier = 1 + diff * 0.05;
  const multiplier = Math.max(0.5, Math.min(2.5, rawMultiplier));
  return Math.max(1, Math.floor(baseXP * multiplier));
}

// src/systems/world/WorldSystem.ts (updated in Unit 4):
import { calculateXPReward } from '@/systems/combat/Formulas';
// ... in handleMobDeath:
const playerLevel = this.characterSystem.getCurrentLevel();
const xp = calculateXPReward(mobDef.level, playerLevel, mobDef.xpReward);
this.characterSystem.addExperience(xp);
```

This is cleaner than the setter-injection approach because the calculation has no state.

---

## Pattern CO-11: CombatScene On-Demand Lifecycle (Q10 = B)

CombatScene starts on `COMBAT_STARTED` and stops on `COMBAT_ENDED`:

```typescript
// In GameScene (when Unit 5 lands; placeholder wiring for Unit 4):
eventBus.on(GameEvent.COMBAT_STARTED, () => this.scene.launch('CombatScene'));
eventBus.on(GameEvent.COMBAT_ENDED, () => this.scene.stop('CombatScene'));
```

For Unit 4 standalone (before GameScene exists), CombatScene is registered in `main.ts`'s Phaser config but not auto-launched. Tests instantiate CombatEngine directly without Phaser scenes.

---

## Pattern Summary

| Pattern | Decision |
|---|---|
| CO-01 Tick order | Spell → Auto → Player swing → Mob attack |
| CO-02 Pause | Idempotent flag; checked at tick start |
| CO-03 Pause timing | Catch-up throttled to one swing per tick |
| CO-04 Events | Additive — COMBAT_HIT stays simple; new DAMAGE_DEALT added |
| CO-05 Visual effects | Create + tween auto-destroy |
| CO-06 Damage numbers | Floating with x-jitter; color-coded |
| CO-07 Automation coupling | Bidirectional setter injection |
| CO-08 Death modal | Event-driven; temporary wiring via GameErrorOverlay until Unit 5 |
| CO-09 Telemetry | FIFO ring buffer (100 entries) |
| CO-10 XP reward | Pure utility in Formulas.ts |
| CO-11 CombatScene | On-demand launch via combat events |
