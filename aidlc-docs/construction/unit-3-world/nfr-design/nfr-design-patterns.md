# Unit 3 — NFR Design Patterns

## Inherited from Units 1 + 2

All earlier patterns apply: ServiceBase + IDisposable, Result types for failures, EventBus subscription tracking, IdGenerator, Logger conventions.

---

## Pattern WO-01: Per-Operation Tick Resilience (Q1 = A)

`WorldSystem.tick()` runs three sub-operations: fire respawns, expire corpses, run aggro. Each is independently try/catch'd so one failure doesn't stop the rest of the tick.

```typescript
tick(): void {
  if (!this.state.world.activeZoneId) return;
  const now = Date.now();

  // 1. Fire respawn timers
  const due = this.state.world.respawnTimers.filter((t) => t.spawnAt <= now);
  for (const timer of due) {
    try {
      this.spawnMob(timer.mobDefId);
    } catch (err) {
      Logger.error('Respawn timer failed', { mobDefId: timer.mobDefId, error: String(err) });
    }
  }
  this.state.world.respawnTimers = this.state.world.respawnTimers.filter((t) => t.spawnAt > now);

  // 2. Expire corpses
  try {
    this.state.world.corpses = this.state.world.corpses.filter((c) => c.expiresAt > now);
  } catch (err) {
    Logger.error('Corpse expiry failed', { error: String(err) });
  }

  // 3. Aggro tick
  if (now - this.state.world.aggroTimer.lastTickAt >= AGGRO_TICK_INTERVAL_MS) {
    this.state.world.aggroTimer.lastTickAt = now;
    try {
      this.runAggroChecks();
    } catch (err) {
      Logger.error('Aggro check failed', { error: String(err) });
    }
  }

  // 4. Character regen (Unit 2)
  try {
    this.characterSystem.tick(WORLD_TICK_INTERVAL_MS);
  } catch (err) {
    Logger.error('Character tick failed', { error: String(err) });
  }
}
```

The outer `setInterval` wrapper additionally try/catches the whole tick to prevent a runaway interval.

---

## Pattern WO-02: Highest-Level Aggro Selection (Q2 = C)

When multiple aggressive mobs roll for engagement on the same tick, sort eligible candidates by mob level descending and pick the top:

```typescript
runAggroChecks(): void {
  if (this.characterSystem.getCharacter().isDead) return;
  if (this.combatActive()) return;

  const eligible = this.state.world.mobInstances
    .map((inst) => {
      const def = this.dataManager.getMob(inst.mobDefId);
      return def && def.aggro && !inst.isAggroed && !inst.inCombatWith ? { inst, def } : null;
    })
    .filter((x): x is { inst: MobInstance; def: MobDefinition } => x !== null)
    .filter(() => this.random() < this.aggroChance);  // each rolls independently

  if (eligible.length === 0) return;

  // Highest-level first (Q2 = C)
  eligible.sort((a, b) => b.def.level - a.def.level);
  const picked = eligible[0];

  picked.inst.isAggroed = true;
  Logger.info('Mob aggro initiated', { mobInstanceId: picked.inst.id, level: picked.def.level });
  this.eventBus.emit(GameEvent.MOB_ENGAGED_PLAYER, {
    mobInstanceId: picked.inst.id,
    reason: 'aggro',
  });
}
```

This creates a meaningful threat curve: the toughest aggressive mob in the zone goes first.

---

## Pattern WO-03: Travel-as-Flee During Combat (Q3 = B)

`travelTo(zoneId)` does NOT check whether combat is active. The zone change abandons any active combat:

```typescript
travelTo(zoneId): Result {
  const validation = this.validateTravel(this.state.world.activeZoneId, zoneId);
  if (!validation.ok) return validation;

  this.enterZone(zoneId);   // hard despawn clears mobInstances → in-combat target gone
  return okVoid();
}
```

The `ZONE_CHANGED` event signals Unit 4 (CombatEngine) to end combat. The player keeps any XP/loot earned up to that point but loses the encounter.

**Trade-off**: lets players abuse zone-flee to escape death. Acceptable for a single-player idle game; can be rebalanced later (e.g., zone cooldown after combat).

---

## Pattern WO-04: Defensive Array Returns (Q4 = A)

Public accessors return shallow copies to prevent external mutation:

```typescript
getActiveMobs(): MobInstance[] {
  return [...this.state.world.mobInstances];
}

getCorpses(): CorpseInstance[] {
  return [...this.state.world.corpses];
}
```

The returned arrays are fresh; mutating them does NOT affect WorldSystem. Mutating a returned `MobInstance` object itself DOES affect WorldSystem (shallow copy) — by design, since CombatEngine needs to mutate `currentHP`. For UI consumers that need a fully immutable snapshot, JSON-clone the result.

---

## Pattern WO-05: Tick Pause on Scene Shutdown (Q5 = B)

`WorldSystem.startTick()` is called from `GameScene.create()`. `stopTick()` is called from `GameScene.shutdown()`:

```typescript
// In GameScene:
create(): void {
  // ... setup ...
  this.worldSystem.startTick();
}

shutdown(): void {
  this.worldSystem.stopTick();
  // ... other cleanup ...
}
```

When the player returns to MainMenu, the world tick pauses. Mob respawn timers continue to be valid (they're absolute `spawnAt` epoch times); on next GameScene start, due timers fire immediately and overdue spawns happen in a burst.

**Consequence**: tab-background throttling (Q1 from NFR Reqs) still applies during gameplay; full pause only happens when the player exits to MainMenu.

---

## Pattern WO-06: Best-Effort Loot Delivery (Q6 = A)

`deliverLoot` never throws. It tries to place items in inventory; whatever doesn't fit goes to the corpse. Gold always auto-deposits (no overflow possible — copper is a single integer).

```typescript
deliverLoot(slainInstance, drop): void {
  this.characterSystem.getInventory().copper += drop.gold;
  if (drop.gold > 0) {
    this.eventBus.emit(GameEvent.ITEM_LOOTED, { itemId: 'gold', rarity: 'common' });
  }

  const overflowItems: CorpseItem[] = [];
  for (const item of drop.items) {
    let remaining = item.quantity;
    while (remaining > 0) {
      const result = this.characterSystem.addItemToInventory(item.definitionId);
      if (result.ok) {
        remaining -= 1;
      } else {
        overflowItems.push({
          instanceId: IdGenerator.newId(),
          definitionId: item.definitionId,
          quantity: remaining,
        });
        break;
      }
    }
  }

  if (overflowItems.length > 0) {
    this.state.world.corpses.push({
      id: IdGenerator.newId(),
      mobDefId: slainInstance.mobDefId,
      zoneId: this.state.world.activeZoneId!,
      diedAt: Date.now(),
      expiresAt: Date.now() + CORPSE_DESPAWN_MS,
      remainingLoot: overflowItems,
      remainingGold: 0,
    });
  }
}
```

---

## Pattern WO-07: Mob Position Field (Q7 = A)

MobInstance gains an optional `position?: { x: number; y: number }` field. The spawner assigns a random position within the zone's bounds (default 1280×720 viewport):

```typescript
interface MobInstance {
  // ... existing fields ...
  position?: { x: number; y: number };
}

private generateSpawnPosition(): { x: number; y: number } {
  return {
    x: 100 + this.random() * 1080,   // 100..1180 (avoid edges)
    y: 200 + this.random() * 420,    // 200..620 (avoid UI areas)
  };
}
```

v1.0 doesn't read this field — UI panels enumerate mobs by ID. Unit 5 (UI System) will read positions when Phaser sprite rendering lands. Including the field now avoids a save schema migration later.

---

## Pattern WO-08: Double-Engage Prevention (Q8 = B)

Defense-in-depth against duplicate combat starts:

**Layer 1** (Unit 3): `isAggroed` flag on MobInstance prevents the same mob from re-rolling aggro:
```typescript
if (mobInstance.isAggroed) continue;   // aggro check skips
```

**Layer 2** (Unit 3): "skip-if-in-combat" guard at the start of `runAggroChecks`:
```typescript
if (this.combatActive()) return;
```

**Layer 3** (Unit 4 — contract): CombatEngine subscribes to `MOB_ENGAGED_PLAYER` and ignores events when combat is already active. Even if Unit 3's guards have a bug, Unit 4 won't double-start combat.

```typescript
// Pseudocode for Unit 4's contract:
eventBus.on(MOB_ENGAGED_PLAYER, (payload) => {
  if (this.isInCombat()) return;  // arbiter
  this.startCombat(payload.mobInstanceId);
});
```

---

## Pattern WO-09: Combat-Active Detection

`WorldSystem.combatActive()` is a helper that asks Unit 4 (when present) whether combat is active. For Unit 3 alone, it returns `false`:

```typescript
private combatActive(): boolean {
  // Placeholder — Unit 4 will wire its CombatEngine reference into WorldSystem via a setter.
  return this.combatEngineRef?.isInCombat() ?? false;
}

setCombatEngine(engine: { isInCombat: () => boolean }): void {
  this.combatEngineRef = engine;
}
```

This setter-injection pattern matches the `AutomationSystem ↔ CombatEngine` setter pattern documented in `application-design.md`'s circular-dependency-prevention section.

---

## Pattern Summary

| Pattern | Decision |
|---|---|
| WO-01 Tick resilience | Per-operation try/catch |
| WO-02 Aggro selection | Highest-level mob wins |
| WO-03 Travel in combat | Force-zone (flee) |
| WO-04 Array returns | Defensive shallow copies |
| WO-05 Tick lifecycle | Start in GameScene.create / stop in shutdown |
| WO-06 Loot delivery | Best-effort with corpse overflow |
| WO-07 Mob position | Optional field; spawner assigns; UI reads later |
| WO-08 Double-engage prevention | isAggroed flag + skip-if-in-combat + Unit 4 arbiter |
| WO-09 Combat-active detection | Setter injection of CombatEngine reference |
