# Unit 3 — Business Logic Model

## Zone Entry Flow (Q2 = A: Fully Populated, Q3 = A: Hard Despawn)

```
enterZone(zoneId):
  if currentZone === zoneId: return { ok: true } (no-op)

  // Validate travel (only enforced for navigation; first entry from MainMenu bypasses)
  if currentZone !== null:
    const validation = validateTravel(currentZone, zoneId)
    if not validation.ok: return validation

  // Hard despawn current zone (Q3 = A)
  cleanupZone()                            // clears mobInstances, corpses, respawnTimers

  worldState.activeZoneId = zoneId
  worldState.lastEnteredAt = new Date().toISOString()

  // Fully populate (Q2 = A)
  const zoneDef = dataManager.getZone(zoneId)
  for entry in zoneDef.mobPool:
    for i = 0 ... entry.maxConcurrent - 1:
      spawnMob(entry.mobId)

  eventBus.emit(ZONE_CHANGED, { fromZoneId: previousZone, toZoneId: zoneId })
  return { ok: true }

cleanupZone():
  worldState.mobInstances = []
  worldState.corpses = []
  worldState.respawnTimers = []
  worldState.aggroTimer.lastTickAt = 0
```

---

## Travel Validation Flow (Q7 = A: Strict)

```
validateTravel(fromZoneId, toZoneId):
  const fromDef = dataManager.getZone(fromZoneId)
  if not fromDef: return fail('invalid_target')

  const connection = fromDef.connections.find(c => c.toZoneId === toZoneId)
  if not connection: return fail('invalid_target')

  if connection.unlockCondition:
    const cond = connection.unlockCondition
    switch cond.type:
      case 'level':
        const c = characterSystem.getCharacter()
        if c.level < cond.requiredLevel:
          Logger.info('Travel blocked: level requirement', { required: cond.requiredLevel, current: c.level })
          return fail('level_too_low')
      case 'item':
        if not characterSystem.hasItem(cond.requiredItemId):    // requires future Unit 2 helper
          return fail('item_not_found')
      case 'quest':
        // Quests not implemented in v1.0; always block
        return fail('invalid_target')

  return ok()
```

For v1.0, the only condition type in `zones.json` is `level`. The `item`/`quest` branches are placeholders.

---

## Spawn Flow (Q1 = B: Per-mob Respawn Timers)

```
spawnMob(mobDefId):
  const mobDef = dataManager.getMob(mobDefId)
  if not mobDef: return null

  const instance: MobInstance = {
    id: IdGenerator.newId(),
    mobDefId,
    currentHP: mobDef.hp,
    maxHP: mobDef.hp,
    spawnedAt: Date.now(),
    inCombatWith: null,
    isAggroed: false,
  }
  worldState.mobInstances.push(instance)
  Logger.debug('Mob spawned', { mobDefId, instanceId: instance.id })
  eventBus.emit(MOB_SPAWNED, { mobInstanceId: instance.id, mobId: mobDefId })
  return instance

despawnMob(instanceId, reason: 'killed' | 'cleanup' | 'expired'):
  const idx = worldState.mobInstances.findIndex(m => m.id === instanceId)
  if idx === -1: return
  const inst = worldState.mobInstances[idx]
  worldState.mobInstances.splice(idx, 1)

  if reason === 'killed':
    const mobDef = dataManager.getMob(inst.mobDefId)
    if mobDef:
      // Schedule respawn (per-mob timer; not done on cleanup)
      const timer: RespawnTimer = {
        id: IdGenerator.newId(),
        mobDefId: inst.mobDefId,
        spawnAt: Date.now() + mobDef.respawnSeconds * 1000,
      }
      worldState.respawnTimers.push(timer)

  eventBus.emit(MOB_DESPAWNED, { mobInstanceId: instanceId })
```

**Note**: when `cleanupZone()` runs (zone exit), respawnTimers are wiped — no respawns leak across zones.

---

## World Tick (called every 1s by GameScene)

```
tick():
  if worldState.activeZoneId === null: return
  const now = Date.now()

  // 1. Fire respawn timers
  const due = worldState.respawnTimers.filter(t => t.spawnAt <= now)
  for timer in due:
    spawnMob(timer.mobDefId)
  worldState.respawnTimers = worldState.respawnTimers.filter(t => t.spawnAt > now)

  // 2. Expire corpses (Q6 = B: 5min corpse persistence)
  const expiredCorpses = worldState.corpses.filter(c => c.expiresAt <= now)
  for corpse in expiredCorpses:
    Logger.debug('Corpse expired', { mobDefId: corpse.mobDefId })
  worldState.corpses = worldState.corpses.filter(c => c.expiresAt > now)

  // 3. Aggro tick (Q9 = A: auto-engage timer)
  if now - worldState.aggroTimer.lastTickAt >= AGGRO_TICK_INTERVAL_MS:
    worldState.aggroTimer.lastTickAt = now
    runAggroChecks()

  // 4. Call character regen tick (Unit 2 hook)
  characterSystem.tick(1000)
```

---

## Aggro Engagement Flow (Q9 = A)

```
runAggroChecks():
  if characterSystem.getCharacter().isDead: return
  if combatEngine?.isInCombat(): return     // already in combat, skip

  for mobInstance in worldState.mobInstances:
    if mobInstance.isAggroed: continue        // already declared aggro
    if mobInstance.inCombatWith: continue

    const mobDef = dataManager.getMob(mobInstance.mobDefId)
    if not mobDef?.aggro: continue

    if Math.random() < AGGRO_CHANCE_PER_TICK:
      mobInstance.isAggroed = true
      Logger.info('Mob aggro initiated', { mobInstanceId: mobInstance.id, mobDefId: mobDef.id })
      eventBus.emit(MOB_ENGAGED_PLAYER, {
        mobInstanceId: mobInstance.id,
        reason: 'aggro',
      })
      return    // only one aggro per tick to avoid mob train chaos
```

---

## Mob Damage and Death

```
applyDamageToMob(instanceId, damage):
  const inst = worldState.mobInstances.find(m => m.id === instanceId)
  if not inst: return null
  inst.currentHP = Math.max(0, inst.currentHP - damage)
  if inst.currentHP === 0:
    return handleMobDeath(inst)
  return inst

handleMobDeath(inst):
  const mobDef = dataManager.getMob(inst.mobDefId)
  if not mobDef: return inst

  // Roll loot
  const drop = rollLoot(mobDef.lootTableId)

  // Deliver loot (Q5 = A auto-gold; Q6 = B auto-items if room, else corpse)
  deliverLoot(inst, drop)

  // Award XP via character system
  characterSystem.addExperience(mobDef.xpReward)

  // Trigger assists (Q8 = B → effectively A in v1.0)
  triggerAssists(inst)

  // Emit event
  eventBus.emit(COMBAT_MOB_DIED, {
    mobInstanceId: inst.id,
    mobId: mobDef.id,
    xpAwarded: mobDef.xpReward,
  })

  // Despawn (schedules respawn timer)
  despawnMob(inst.id, 'killed')
  return inst
```

---

## Assist Mechanics (Q8 = B → A in v1.0)

```
triggerAssists(slainInstance):
  const slainDef = dataManager.getMob(slainInstance.mobDefId)
  if not slainDef or slainDef.assists.length === 0: return

  for assistId in slainDef.assists:
    for instance in worldState.mobInstances:
      if instance.mobDefId === assistId and not instance.isAggroed:
        instance.isAggroed = true
        eventBus.emit(MOB_ENGAGED_PLAYER, {
          mobInstanceId: instance.id,
          reason: 'assist',
        })
```

This is the "same-zone matching mob IDs" interpretation: any zone-resident mob matching an assist ID will engage.

---

## Loot Flow

### Roll (Q4 = A: Strict Per-Entry Rolls)

```
rollLoot(lootTableId):
  const table = dataManager.getLootTable(lootTableId)
  if not table: return { items: [], gold: 0 }

  const items: { definitionId: string; quantity: number }[] = []

  for entry in table.guaranteedDrops:
    items.push({ definitionId: entry.itemId, quantity: entry.quantity })

  for entry in table.randomDrops:
    if Math.random() < entry.chance:
      const qty = 1 + Math.floor(Math.random() * entry.maxQuantity)
      items.push({ definitionId: entry.itemId, quantity: qty })

  for entry in table.rareDrops:
    if Math.random() < entry.chance:
      items.push({ definitionId: entry.itemId, quantity: 1 })

  let gold = 0
  if table.goldRange:
    const span = table.goldRange.max - table.goldRange.min + 1
    gold = table.goldRange.min + Math.floor(Math.random() * span)

  return { items, gold }
```

### Deliver (Q5 = A auto-gold, Q6 = B auto-items then corpse)

```
deliverLoot(slainInstance, drop: LootDrop):
  const mobDef = dataManager.getMob(slainInstance.mobDefId)

  // Gold always auto-deposits (Q5 = A)
  if drop.gold > 0:
    characterSystem.getInventory().copper += drop.gold
    eventBus.emit(ITEM_LOOTED, { itemId: 'gold', rarity: 'common' })   // simplification: gold uses common rarity

  // Items: try auto-loot; overflow → corpse
  const overflowItems: CorpseItem[] = []
  for drop in drop.items:
    let remaining = drop.quantity
    while remaining > 0:
      const result = characterSystem.addItemToInventory(drop.definitionId)
      if result.ok:
        const itemDef = dataManager.getItem(drop.definitionId)
        eventBus.emit(ITEM_LOOTED, { itemId: drop.definitionId, rarity: itemDef?.rarity ?? 'common' })
        remaining -= 1
      else:
        // Inventory full — put rest on corpse
        overflowItems.push({
          instanceId: IdGenerator.newId(),
          definitionId: drop.definitionId,
          quantity: remaining,
        })
        Logger.info('Inventory full, items left on corpse', { itemId: drop.definitionId, quantity: remaining })
        break

  // Create corpse only if there's something left to retrieve
  if overflowItems.length > 0:
    const corpse: CorpseInstance = {
      id: IdGenerator.newId(),
      mobDefId: slainInstance.mobDefId,
      zoneId: worldState.activeZoneId!,
      diedAt: Date.now(),
      expiresAt: Date.now() + CORPSE_DESPAWN_MS,
      remainingLoot: overflowItems,
      remainingGold: 0,             // gold always auto-loots; never overflows
    }
    worldState.corpses.push(corpse)
```

### Corpse Looting (manual retrieval)

```
lootCorpse(corpseId):
  const corpse = worldState.corpses.find(c => c.id === corpseId)
  if not corpse: return fail('item_not_found')

  // Items
  const remaining: CorpseItem[] = []
  for item in corpse.remainingLoot:
    let qty = item.quantity
    while qty > 0:
      const result = characterSystem.addItemToInventory(item.definitionId)
      if result.ok: qty -= 1
      else:
        remaining.push({ ...item, quantity: qty })
        break
  corpse.remainingLoot = remaining

  // Gold
  if corpse.remainingGold > 0:
    characterSystem.getInventory().copper += corpse.remainingGold
    corpse.remainingGold = 0

  // Auto-cleanup if empty
  if corpse.remainingLoot.length === 0 and corpse.remainingGold === 0:
    worldState.corpses = worldState.corpses.filter(c => c.id !== corpseId)

  return ok()
```

---

## Mob HP Query / Update

```
getActiveMobs(): readonly MobInstance[]    { return worldState.mobInstances }
getMobInstance(id): MobInstance | null     { return worldState.mobInstances.find(m => m.id === id) ?? null }

updateMobHP(instanceId, delta):
  const inst = worldState.mobInstances.find(m => m.id === instanceId)
  if not inst: return null
  return applyDamageToMob(instanceId, -delta)    // negative delta = damage; positive = heal
```

CombatEngine (Unit 4) calls `updateMobHP(id, -damage)` per swing.

---

## Persistence (Q10 = B)

```
serializeWorld(): SerializedWorldState {
  return {
    activeZoneId: worldState.activeZoneId,
    lastEnteredAt: worldState.lastEnteredAt,
  }
}

applyLoaded(serialized: SerializedWorldState): void {
  if serialized.activeZoneId:
    // Re-populate the zone from spawn rules (Q2 = A: fully populated)
    enterZone(serialized.activeZoneId)
}
```
