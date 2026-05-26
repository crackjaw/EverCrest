# Unit 4 — Domain Entities

## CombatState

```typescript
export interface CombatState {
  inCombat: boolean;
  targetMobInstanceId: string | null;
  nextSwingAt: number;              // epoch ms — when next melee swing fires
  activeCast: ActiveCast | null;    // null when no spell is being cast
  appliedBuffs: BuffInstance[];     // mirror of CharacterSystem.BuffStore for UI snapshot
  combatStartedAt: number | null;   // epoch ms
}

export interface ActiveCast {
  spellId: string;
  slotIndex: number;               // memorized slot 0..8
  startedAt: number;               // epoch ms
  completesAt: number;             // epoch ms
}
```

### Invariants
- `inCombat === (targetMobInstanceId !== null)`  (the two are always in sync)
- `nextSwingAt` is meaningful only when `inCombat === true`
- `activeCast?.completesAt > activeCast?.startedAt`

---

## AutomationState

```typescript
export interface AutomationState {
  apBalance: number;
  unlockedAbilities: AutomationAbilityId[];
  campScriptActive: boolean;       // Q10 = A: explicit toggle
  totalKills: number;              // tracked for future milestones
}

export const enum AutomationAbilityId {
  AUTO_ATTACK = 'auto_attack',
  AUTO_PULL = 'auto_pull',
  AUTO_REST = 'auto_rest',
  AUTO_LOOT = 'auto_loot',
  AUTO_SELL = 'auto_sell',
  CAMP_SCRIPT = 'camp_script',
}
```

### Invariants
- `apBalance >= 0`
- No duplicate IDs in `unlockedAbilities`
- `campScriptActive === true` only if `CAMP_SCRIPT` is in `unlockedAbilities`
- `campScriptActive === true` requires `AUTO_ATTACK`, `AUTO_PULL`, `AUTO_REST` all unlocked

---

## AutomationAbilityDefinition

```typescript
export interface AutomationAbilityDefinition {
  id: AutomationAbilityId;
  name: string;
  description: string;
  apCost: number;
  levelRequirement: number;
  prerequisites: AutomationAbilityId[];   // other abilities that must be unlocked first
}
```

The v1.0 catalog (Q8 = C: Full 6 abilities) lives in `automation-abilities.json` (new data file).

---

## DamageEvent (transient, fired through EventBus)

```typescript
export interface DamageEvent {
  attackerId: string;       // 'player' or mobInstance.id
  targetId: string;
  damage: number;
  damageType: 'physical' | 'fire' | 'cold' | 'magic' | 'poison' | 'disease';
  source: 'melee' | 'spell' | 'proc' | 'recurring';
  isCrit?: boolean;
}
```

Combat events from Unit 1's `GameEvent.COMBAT_HIT` get richer payloads in Unit 4. The COMBAT_HIT event type is extended (see refinement below).

---

## GameEvent Extensions (Unit 4)

```typescript
// In GameEvents.ts (added in Unit 4):
SPELL_CAST_STARTED = 'combat:spellCastStarted',
SPELL_CAST_COMPLETED = 'combat:spellCastCompleted',
COMBAT_STARTED = 'combat:started',
COMBAT_ENDED = 'combat:ended',
AUTOMATION_ABILITY_PURCHASED = 'automation:abilityPurchased',
CAMP_SCRIPT_TOGGLED = 'automation:campScriptToggled',

// Payloads
[SPELL_CAST_STARTED]: { spellId: string; slotIndex: number; castTimeMs: number };
[SPELL_CAST_COMPLETED]: { spellId: string; slotIndex: number };
[COMBAT_STARTED]: { mobInstanceId: string };
[COMBAT_ENDED]: { reason: 'killed' | 'fled' | 'player_died' };
[AUTOMATION_ABILITY_PURCHASED]: { abilityId: string };
[CAMP_SCRIPT_TOGGLED]: { active: boolean };
```

The existing `COMBAT_HIT` payload remains compatible: `{ attackerId, targetId, damage }`. UI consumers can opt into the richer `DamageEvent` if needed.

---

## SerializedCombatState / SerializedAutomationState

Only the **persistent** parts survive a save. Mid-combat data (target, cast, swing timer, applied buffs) is reset on load:

```typescript
export interface SerializedCombatState {
  // intentionally empty for v1.0 — combat doesn't persist across sessions
}

export interface SerializedAutomationState {
  apBalance: number;
  unlockedAbilities: AutomationAbilityId[];
  campScriptActive: boolean;
  totalKills: number;
}
```

`SerializedGameState` becomes:
```typescript
combat: SerializedCombatState;
automation: SerializedAutomationState;
```

On load, `CombatEngine.applyLoaded()` no-ops the combat slice. `AutomationSystem.applyLoaded(data)` restores AP balance + unlocked abilities + camp script flag.

---

## Constants (Unit 4)

```typescript
export const ATTACK_LOOP_TICK_MS = 250;       // CombatEngine runs every 250ms; per-weapon delays drive actual swings
export const DEATH_MODAL_AUTO_DISMISS_MS = 0; // Q7 = B: modal requires explicit OK; no auto-dismiss
export const UNARMED_DELAY_MS = 4000;
export const UNARMED_DAMAGE = { min: 1, max: 2 };
```

---

## v1.0 Automation Ability Catalog

| ID | Name | AP Cost | Level Req | Prerequisites |
|---|---|---|---|---|
| `auto_attack` | Auto-Attack | 10 | 5 | — |
| `auto_pull` | Auto-Pull | 25 | 10 | `auto_attack` |
| `auto_rest` | Auto-Rest | 25 | 10 | — |
| `auto_loot` | Auto-Loot | 15 | 15 | — |
| `auto_sell` | Auto-Sell | 25 | 20 | `auto_loot` |
| `camp_script` | Camp Script | 75 | 25 | `auto_attack`, `auto_pull`, `auto_rest` |

Total: 175 AP for the full set. With 1% XP conversion (Q9 = C), the full set is affordable by mid-level 30.

Stored as `public/data/automation-abilities.json` with a Zod schema validated at boot.
