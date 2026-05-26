# Unit 2 — NFR Design Patterns

## Inherited from Unit 1

All Unit 1 patterns continue to apply: ServiceBase + IDisposable, EventBus subscription tracking, IDs from `IdGenerator`, Logger conventions, error overlay, save corruption modal.

The patterns below are Unit 2 additions or refinements.

---

## Pattern CH-01: Item Slot Location (Discriminated Union)

All inventory operations (equip, unequip, moveItem, addToInventory) take a structured `ItemLocation` instead of a flat slot ID:

```typescript
export type ItemLocation =
  | { kind: 'equipment'; slot: EquipmentSlot }
  | { kind: 'container'; index: number }                  // 0..7
  | { kind: 'bag-sub'; containerIndex: number; slotIndex: number };
```

**Why structured over flat numbering**:
- Type-safe: cannot accidentally pass an equipment-slot index as a bag-sub slot
- Self-documenting at call sites: `equip({ kind: 'container', index: 3 }, EquipmentSlot.PRIMARY)` reads better than `equip(3, EquipmentSlot.PRIMARY)`
- Extension-friendly: future "bank" or "shared storage" slot kinds slot in without breaking existing code

A small helper module `src/utils/InventoryHelpers.ts` provides:

```typescript
export function locationEquals(a: ItemLocation, b: ItemLocation): boolean;
export function isEmpty(state: InventoryState, loc: ItemLocation): boolean;
export function findFirstEmpty(state: InventoryState): ItemLocation | null;
export function itemAt(state: InventoryState, loc: ItemLocation): ItemInstance | null;
```

---

## Pattern CH-02: Result Type Convention (String-Union Failure Codes)

Public API methods that can fail return:

```typescript
export type Result<T = void> = { ok: true; value: T } | { ok: false; reason: FailureCode };

export type FailureCode =
  // Equip failures
  | 'class_restricted'
  | 'level_too_low'
  | 'slot_mismatch'
  | 'armor_type_restricted'
  | 'weapon_type_restricted'
  | 'item_not_found'
  | 'inventory_full'
  | 'bag_not_empty'
  | 'overflow_no_room'
  // Spell memorization
  | 'in_combat'
  | 'invalid_slot'
  | 'spell_unknown'
  // Stat allocation
  | 'no_points_available'
  | 'stat_hard_cap'
  // Travel / generic
  | 'invalid_target';
```

**Why string literal union (Q5 = A)**: type-safe exhaustive checks via TypeScript's `never`-narrowing; UI maps codes to localized strings via `t('error.' + code)`. Additional `context` data, when needed, is logged via Logger but not returned in the Result — keeps the type signature small.

---

## Pattern CH-03: Synchronous Recalc After Mutation

Every public mutation method ends with a call to `recalculateDerivedStats()` before returning:

```typescript
equip(loc, targetSlot): Result {
  // ... validation, slot swap ...
  this.recalculateDerivedStats();   // sync at end
  this.eventBus.emit(STAT_CHANGED, { stat: 'derived' });
  return { ok: true, value: undefined };
}
```

**Why sync (Q3 = A)**:
- Predictable: callers can read `getMaxHP()` immediately after `equip()` and get the new value
- Matches "no cache" decision from NFR Reqs (Q1 = A): both are about simplicity over micro-optimization
- Recalc is cheap (O(21) addition + a few `effectiveStat` calls)

No dirty flags, no lazy invalidation, no scheduled recalc — the simpler model wins.

---

## Pattern CH-04: BuffStore Interface (Unit 4 Integration)

Unit 2 exposes a `BuffStore` API. Unit 4 calls `addBuff(buff)` / `removeBuff(buffInstanceId)`; Unit 2 owns the active buff list and includes their stat bonuses in every derived-stat computation.

```typescript
export interface BuffInstance {
  instanceId: string;
  spellId: string;                    // source spell (via DataManager)
  appliedAt: number;                  // epoch ms
  expiresAt: number;                  // epoch ms
  effects: BuffEffect[];              // already-resolved from spell definition
}

export class BuffStore {
  addBuff(buff: BuffInstance): void;
  removeBuff(buffInstanceId: string): boolean;
  getActiveBuffs(): readonly BuffInstance[];
  expireDueBuffs(now: number): BuffInstance[];  // removes + returns expired; called each tick
}
```

`CharacterSystem` holds a `private buffs: BuffStore` and:
- `computeMaxHP/MP/AC/ATK` sum buff bonuses alongside equipment bonuses
- `tick()` calls `buffs.expireDueBuffs(now)` and emits `BUFF_EXPIRED` for each

**Why Unit 2 owns the store (Q4 = A)**:
- Stat-derivation logic stays in one place (no scattered "compute with buffs" paths)
- Unit 4 has a clean push API; no per-tick parameter threading
- Future buff sources (consumables, environmental effects) plug into the same store

---

## Pattern CH-05: Auto-Save Debouncing (2s)

`PersistenceSystem.requestSave()` (added in Unit 6) is debounced 2 seconds. Rapid-fire equips during combat collapse into a single localStorage write.

```typescript
// In PersistenceSystem (Unit 6 will own this; Unit 2 uses the existing eventBus.emit pattern):
private saveTimer: number | null = null;
requestSave(): void {
  if (this.saveTimer !== null) clearTimeout(this.saveTimer);
  this.saveTimer = window.setTimeout(() => {
    this.save();
    this.saveTimer = null;
  }, 2000);
}
```

For Unit 2, this is signaled via a new event:

```typescript
// In GameEvents.ts (add):
SAVE_REQUESTED = 'persistence:saveRequested',
```

Mutation methods emit `SAVE_REQUESTED`; Unit 6's PersistenceSystem listens and debounces. Until Unit 6 lands, the listener is the existing periodic auto-save loop with no behavior change.

**Why debounce 2s (Q7 = B)**: Single equip = save; 5 equips in 1 second = 1 save. Player data loss window stays ≤ 2 seconds, an acceptable trade for write reduction. Window matches the response time most players would consider "instant."

---

## Pattern CH-06: Batched Skill-Up Events

Per Q6 = B: `practiceSkill()` does not directly emit events. Instead, `CharacterSystem` collects skill-ups across a combat tick and emits a single batched event when the tick completes:

```typescript
// In CharacterSystem:
private pendingSkillUps: { skillId: string; oldValue: number; newValue: number }[] = [];

practiceSkill(skillId): boolean {
  // ... existing logic; if skill goes up:
  this.pendingSkillUps.push({ skillId, oldValue, newValue });
}

// Called at the end of each combat tick by CombatEngine (Unit 4):
flushPendingEvents(): void {
  if (this.pendingSkillUps.length === 0) return;
  this.eventBus.emit(SKILL_UPS, { upgrades: this.pendingSkillUps });
  this.pendingSkillUps = [];
}
```

**New event** in `GameEvents.ts`:
```typescript
SKILL_UPS = 'character:skillUps',
```
with payload `{ upgrades: { skillId: string; oldValue: number; newValue: number }[] }`.

**Why batched (Q6 = B)**: a single combat tick can practice 2-3 skills (weapon + defense + class skill); per-skill events would triple the EventBus traffic without UX benefit.

---

## Pattern CH-07: Bag Auto-Spill on Unequip

When unequipping a bag from a container slot, contents auto-spill into other top-level container slots:

```
unequipBag(containerIndex):
  bag = inventory.containers[containerIndex]
  if not bag: return { ok: false, reason: 'item_not_found' }
  bagDef = dataManager.getItem(bag.definitionId)
  if bagDef.bagSlots === undefined: return { ok: false, reason: 'slot_mismatch' }

  contents = inventory.bagContents[containerIndex].filter(i => i !== null)
  // Count available top-level slots (excluding the one we're unequipping)
  available = inventory.containers.filter((c, i) => c === null && i !== containerIndex).length
  if contents.length > available:
    return { ok: false, reason: 'overflow_no_room' }

  // Move each content item into the first available top-level slot
  for item in contents:
    const slot = inventory.containers.findIndex((c, i) => c === null && i !== containerIndex)
    inventory.containers[slot] = item

  // Now place the bag itself into the inventory (where? player must have intent — this method is only called
  // when player drag-drops bag onto an inventory slot; that target slot is the new home).
  // Then clear the original container slot:
  inventory.containers[containerIndex] = null
  inventory.bagContents[containerIndex] = []

  recalculateDerivedStats()
  emit(SAVE_REQUESTED)
  return { ok: true }
```

**Why auto-spill (Q2 = B)**: matches player intent ("I just want to swap bags"); blocking would force tedious manual emptying. Overflow guard prevents item loss — failure is recoverable.

---

## Pattern CH-08: Pending Stat Allocation with Confirm

The Character Sheet panel (Unit 5) maintains a local "pending allocations" map; `CharacterSystem.allocateStatPoints(allocations)` commits them all at once:

```typescript
// In CharacterSheetPanel (Unit 5 — sketched here):
let pending: Partial<Record<CharacterStat, number>> = {};
function previewIncrement(stat: CharacterStat) {
  if (sum(pending) >= character.unallocatedStatPoints) return;
  pending[stat] = (pending[stat] ?? 0) + 1;
  rerender();   // shows pending value alongside committed value
}
function commit() {
  const result = characterSystem.allocateStatPoints(pending);
  if (result.ok) pending = {};
  rerender();
}
function reset() { pending = {}; rerender(); }
```

`CharacterSystem.allocateStatPoints(allocations)` is the existing bulk-allocate method from business-logic-model.md — no API change needed.

**Why pending commit (Q8 = B)**: stat allocation in v1.0 is irreversible (no respec until post-v1.0). Preview-and-confirm prevents misclicks; matches the gravity of the decision.

---

## Pattern Summary

| Pattern | Decision |
|---|---|
| CH-01 Slot addressing | Structured discriminated union |
| CH-02 Result types | String-literal failure codes |
| CH-03 Stat recalc | Synchronous after every mutation |
| CH-04 Buff integration | Unit 2 owns BuffStore; Unit 4 calls add/removeBuff |
| CH-05 Auto-save | Debounced 2s via SAVE_REQUESTED event |
| CH-06 Skill-up events | Batched per combat tick |
| CH-07 Bag unequip | Auto-spill into top-level; block on overflow |
| CH-08 Stat allocation UX | Pending allocations with Confirm/Reset (UI-driven) |
