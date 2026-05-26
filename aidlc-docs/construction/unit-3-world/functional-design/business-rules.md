# Unit 3 — Business Rules

## Constants

```typescript
export const CORPSE_DESPAWN_MS = 300_000;        // 5 minutes
export const AGGRO_TICK_INTERVAL_MS = 2_000;     // every 2s
export const AGGRO_CHANCE_PER_TICK = 0.15;       // per aggressive mob per tick
export const WORLD_TICK_INTERVAL_MS = 1_000;     // GameScene calls tick() every 1s
```

---

## Rule WORLD-01: Spawn Cadence (Q1 = B)

When a mob is killed, schedule a single respawn timer set to fire at `Date.now() + mobDef.respawnSeconds * 1000`. No global polling; world tick simply fires due timers.

**Verification**:
- After `despawnMob(id, 'killed')`, exactly one `RespawnTimer` entry exists with the matching `mobDefId`
- The timer fires within `±1000ms` of the scheduled time (world tick is 1s)
- After `cleanupZone()`, no timers remain

---

## Rule WORLD-02: Zone-Entry Population (Q2 = A)

On `enterZone(zoneId)`, the world spawns exactly `entry.maxConcurrent` instances of each mob in the zone's `mobPool` immediately (no weighted selection, no delayed staging).

**Verification**:
- Immediately after `enterZone()`, for each `entry ∈ zoneDef.mobPool`:
  - `mobInstances.filter(m => m.mobDefId === entry.mobId).length === entry.maxConcurrent`

---

## Rule WORLD-03: Hard Despawn on Zone Exit (Q3 = A)

`cleanupZone()` (called by `enterZone()` before setting the new zone) clears:
- All `mobInstances`
- All `corpses`
- All `respawnTimers`
- Resets `aggroTimer.lastTickAt = 0`

No state from the previous zone leaks into the new zone.

**Verification**:
- After `cleanupZone()`, `mobInstances.length === 0`, `corpses.length === 0`, `respawnTimers.length === 0`

---

## Rule WORLD-04: Loot Roll Semantics (Q4 = A)

For a kill at loot table T:
- Drop every entry in `T.guaranteedDrops` with its specified `quantity`
- For each entry in `T.randomDrops`, roll uniform `[0, 1)`; if < `chance`, drop `1 + floor(random * maxQuantity)` items
- For each entry in `T.rareDrops`, roll uniform `[0, 1)`; if < `chance`, drop 1 item
- If `T.goldRange` is set, drop `min + floor(random * (max - min + 1))` gold

Rolls are independent. No cap on total items per kill.

**Verification (PBT)**:
- Over 10,000 kills against a known table, `randomDrops[i]` average occurrence rate is within `±5%` of `chance`
- `guaranteedDrops` always present in every drop
- Gold is always in `[min, max]` inclusive

---

## Rule WORLD-05: Loot Delivery (Q5 = A, Q6 = B)

Gold always auto-deposits into `inventory.copper`. Items attempt auto-loot into inventory; overflow goes to a CorpseInstance.

```
ROOM(item) := characterSystem.addItemToInventory(item.definitionId).ok
deliverLoot:
  copper += drop.gold
  for each (item, qty) in drop.items:
    while qty > 0:
      if ROOM(item): qty -= 1
      else: corpse.remainingLoot.push({ definitionId: item.id, quantity: qty }); break
  if corpse.remainingLoot.length > 0: worldState.corpses.push(corpse)
```

A corpse with no remaining loot is never created.

---

## Rule WORLD-06: Corpse Lifetime (Q6 = B)

```
CorpseInstance.expiresAt = CorpseInstance.diedAt + CORPSE_DESPAWN_MS
```

On each world tick, corpses where `expiresAt <= now` are removed silently. Any unlooted items are lost.

**Edge case**: If the player loots a corpse and it becomes empty, the corpse is removed immediately (next tick) regardless of `expiresAt`.

---

## Rule WORLD-07: Travel Validation (Q7 = A)

`travelTo(zoneId)` fails with a specific failure code when an unlock condition is not met:

| Condition | Failure Code |
|---|---|
| `connection.unlockCondition.type === 'level'` and player level < required | `level_too_low` |
| `connection.unlockCondition.type === 'item'` and item not in inventory | `item_not_found` |
| `connection.unlockCondition.type === 'quest'` | `invalid_target` (quests not in v1.0) |
| No `connection` between fromZoneId and toZoneId | `invalid_target` |

Failure is surfaced via the `Result` type; UI maps the code to a localized message (via i18n `t('error.' + code)`).

---

## Rule WORLD-08: Aggro Engagement (Q9 = A)

The aggro timer fires at most every `AGGRO_TICK_INTERVAL_MS` (2000ms). Each tick iterates active mob instances:
- Skip if `mobInstance.isAggroed` or `mobInstance.inCombatWith !== null`
- Skip if combat is already active (player can only fight one mob at a time in v1.0)
- Skip if player is dead
- If `mobDef.aggro === true` and `Math.random() < AGGRO_CHANCE_PER_TICK`:
  - Set `mobInstance.isAggroed = true`
  - Emit `MOB_ENGAGED_PLAYER` event
  - Stop iteration (only one engagement per tick)

Unit 4 (CombatEngine) is responsible for converting the `MOB_ENGAGED_PLAYER` event into a combat session.

**Verification**:
- Aggro never fires more than once per `AGGRO_TICK_INTERVAL_MS`
- Aggro never fires when combat is in progress
- Aggro never targets the player when `character.isDead === true`

---

## Rule WORLD-09: Assist Triggering (Q8 = B → effectively A)

When a mob dies (`handleMobDeath`), for every `assistId` in its `mobDef.assists[]`:
- For every active mob instance with `mobDefId === assistId` and `isAggroed === false`:
  - Set `isAggroed = true`
  - Emit `MOB_ENGAGED_PLAYER` with `reason: 'assist'`

Assists do not check `mobDef.aggro` — they bypass the aggro flag (loyal mobs help even non-aggressive kin).

Assists fire only when the player kills the mob; non-combat deaths (e.g., expiration) do not trigger assists.

---

## Rule WORLD-10: Mob Concurrency Cap

`spawnMob(mobDefId)` is gated by the active zone's `maxConcurrent` for that mob in `zoneDef.mobPool`. If the cap is already reached, `spawnMob()` returns `null` without spawning.

This protects against duplicate respawn timers (defensive — should not occur with Q1 = B per-mob timer model, but guards against bugs).

**Verification**:
- `mobInstances.filter(m => m.mobDefId === id).length <= maxConcurrent` always holds for the current zone

---

## Rule WORLD-11: MobInstance Persistence (Q10 = B)

Only `activeZoneId` and `lastEnteredAt` are serialized to save. On load:
1. If `activeZoneId === null`: player returns to MainMenu (no auto-enter)
2. If `activeZoneId !== null`: `WorldSystem.applyLoaded` calls `enterZone(activeZoneId)` which fully repopulates the zone per WORLD-02

This means: a player who quit mid-fight returns to a fresh zone with no record of the encounter (other than XP/gold they earned before the save).

---

## Rule WORLD-12: Combat Integration Surface

WorldSystem provides the following API to Unit 4 (CombatEngine):

```typescript
interface CombatWorldApi {
  getActiveMobs(): readonly MobInstance[];
  getMobInstance(id): MobInstance | null;
  updateMobHP(id, delta): MobInstance | null;
  getMobDefinition(mobDefId): MobDefinition | undefined;     // pass-through to DataManager
}
```

Unit 4 subscribes to `MOB_ENGAGED_PLAYER` events to initiate combat sessions.

---

## Verification (PBT and Unit Tests)

| Rule | Test |
|---|---|
| WORLD-01 | Unit test: kill → exactly one respawn timer; timer fires at scheduled time ±1s |
| WORLD-02 | Unit test: after enterZone(), per-mob counts match maxConcurrent |
| WORLD-03 | Unit test: after enterZone(B) from enterZone(A), no A-zone instances remain |
| WORLD-04 | PBT (500 runs): guaranteedDrops always present; randomDrops within ±5% of chance over 10k samples |
| WORLD-05 | Unit test: full inventory → items overflow to corpse; gold always deposits |
| WORLD-06 | Unit test: corpse with expiresAt < now removed on next tick |
| WORLD-07 | Unit test: travel fails with `level_too_low` when underleveled; succeeds otherwise |
| WORLD-08 | Unit test: aggro fires at most once per AGGRO_TICK_INTERVAL_MS; skipped during combat |
| WORLD-09 | Unit test: killing a mob with assists triggers MOB_ENGAGED_PLAYER for kin |
| WORLD-10 | PBT: mob count per type never exceeds maxConcurrent over arbitrary sequences |
| WORLD-11 | Unit test: serializeWorld → applyLoaded → mob pool matches zone definition |
