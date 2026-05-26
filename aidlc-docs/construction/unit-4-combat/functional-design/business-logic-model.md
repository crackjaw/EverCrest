# Unit 4 — Business Logic Model

## Combat Lifecycle

### Start Combat

```
startCombat(mobInstanceId):
  if combatState.inCombat: return                            // double-engage prevention
  const mob = worldSystem.getMobInstance(mobInstanceId)
  if not mob or character.isDead: return

  combatState.inCombat = true
  combatState.targetMobInstanceId = mobInstanceId
  combatState.combatStartedAt = Date.now()
  combatState.nextSwingAt = Date.now() + getWeaponDelayMs()
  combatState.activeCast = null

  mob.inCombatWith = 'player'

  Logger.info('Combat started', { mobInstanceId, mobDefId: mob.mobDefId })
  eventBus.emit(COMBAT_STARTED, { mobInstanceId })
```

### End Combat

```
endCombat(reason):
  const targetId = combatState.targetMobInstanceId
  combatState.inCombat = false
  combatState.targetMobInstanceId = null
  combatState.nextSwingAt = 0
  combatState.activeCast = null
  combatState.combatStartedAt = null

  if targetId:
    const mob = worldSystem.getMobInstance(targetId)
    if mob: mob.inCombatWith = null

  Logger.info('Combat ended', { reason })
  eventBus.emit(COMBAT_ENDED, { reason })
  characterSystem.flushPendingEvents()           // batched SKILL_UPS
```

### Engagement Subscriptions

```
constructor:
  subscribe(MOB_ENGAGED_PLAYER, ({ mobInstanceId }) => {
    if combatActive(): return                                 // Pattern WO-08 Layer 3 arbiter
    startCombat(mobInstanceId)
  })
  subscribe(ZONE_CHANGED, () => {
    if combatActive(): endCombat('fled')                      // Pattern WO-03 force-zone
  })
  subscribe(COMBAT_PLAYER_DIED, () => {
    if combatActive(): endCombat('player_died')
  })
```

---

## Attack Loop (Q1 = C: Per-Weapon Delay)

A `setInterval` runs at 250ms (ATTACK_LOOP_TICK_MS). Each tick:

```
attackTick():
  if not combatState.inCombat: return
  const now = Date.now()

  // 1. Resolve active spell cast if completion time reached
  if combatState.activeCast and combatState.activeCast.completesAt <= now:
    completeSpellCast()

  // 2. Resolve melee swing if delay elapsed
  if not combatState.activeCast and now >= combatState.nextSwingAt:
    resolveMeleeSwing()
    combatState.nextSwingAt = now + getWeaponDelayMs()

  // 3. Mob attack — mob swings at its own delayMs cadence
  // (tracked per-mob via mob.lastSwingAt; simpler: tick-aligned to 3-second mob swing default)
  resolveMobAttacksIfDue()

getWeaponDelayMs():
  const primary = inventory.equipment.primary
  if primary:
    const def = dataManager.getItem(primary.definitionId)
    return def?.damage?.delayMs ?? UNARMED_DELAY_MS
  return UNARMED_DELAY_MS
```

The 250ms granularity means actual swing timing is within ±250ms of the declared `delayMs` — acceptable for an idle game.

---

## Melee Swing Resolution

```
resolveMeleeSwing():
  const target = worldSystem.getMobInstance(combatState.targetMobInstanceId)
  if not target: endCombat('killed'); return                  // target despawned

  const playerATK = characterSystem.getATK()
  const playerLevel = characterSystem.getCurrentLevel()
  const weapon = inventory.equipment.primary
  const weaponDef = weapon ? dataManager.getItem(weapon.definitionId) : null
  const skillId = weaponDef?.weaponType ?? '1h_blunt'
  const skill = characterSystem.getSkillValue(skillId)
  const mobDef = dataManager.getMob(target.mobDefId)
  const defenderAC = mobDef.armorClass

  const hitChance = calculateHitChance(skill, defenderAC)
  const roll = random()

  if roll < hitChance:
    const damage = calculateMeleeDamage(weaponDef, characterSystem.getCharacter().baseStats.str, skill)
    worldSystem.updateMobHP(target.id, -damage)
    eventBus.emit(COMBAT_HIT, { attackerId: 'player', targetId: target.id, damage })
    characterSystem.practiceSkill(skillId)                   // skill-up chance (Unit 2)
  else:
    eventBus.emit(COMBAT_MISS, { attackerId: 'player', targetId: target.id })

  // If mob died (HP hit 0), worldSystem.updateMobHP returned null/death-handled; CombatEngine catches via COMBAT_MOB_DIED event
```

The `COMBAT_MOB_DIED` event (emitted by WorldSystem on death) is subscribed in CombatEngine:
```
subscribe(COMBAT_MOB_DIED, ({ mobInstanceId }) => {
  if combatState.targetMobInstanceId === mobInstanceId:
    endCombat('killed')
})
```

---

## Mob Attack Resolution

Mobs attack the player on their own cadence. Per-mob attack timing is tracked locally in CombatEngine (not persisted):

```
private mobLastSwingAt = new Map<string, number>()
const MOB_DEFAULT_DELAY_MS = 3000

resolveMobAttacksIfDue():
  const target = worldSystem.getMobInstance(combatState.targetMobInstanceId)
  if not target: return
  const mobDef = dataManager.getMob(target.mobDefId)
  const last = mobLastSwingAt.get(target.id) ?? combatState.combatStartedAt
  if Date.now() < last + MOB_DEFAULT_DELAY_MS: return

  mobLastSwingAt.set(target.id, Date.now())

  // Hit chance against player
  const playerAC = characterSystem.getAC()
  const mobAttackRating = mobDef.level * 10                  // crude approximation
  const hitChance = clamp(0.10, 0.85, mobAttackRating / (mobAttackRating + playerAC))

  if random() < hitChance:
    const damage = mobDef.damageRange.min + floor(random() * (mobDef.damageRange.max - mobDef.damageRange.min + 1))
    characterSystem.modifyHP(-damage)
    eventBus.emit(COMBAT_HIT, { attackerId: target.id, targetId: 'player', damage })

    // Proc abilities (mobs only — Q3 unaffected)
    for proc in mobDef.procAbilities:
      if random() < proc.chance:
        const bonus = proc.damageBonus
          ? proc.damageBonus.min + floor(random() * (proc.damageBonus.max - proc.damageBonus.min + 1))
          : 0
        if bonus > 0:
          characterSystem.modifyHP(-bonus)
          eventBus.emit(COMBAT_HIT, { attackerId: target.id, targetId: 'player', damage: bonus })

    if characterSystem.getCurrentHP() === 0:
      characterSystem.applyDeathPenalty(target.mobDefId)     // Unit 2 method
      endCombat('player_died')
  else:
    eventBus.emit(COMBAT_MISS, { attackerId: target.id, targetId: 'player' })
```

---

## Spell Casting Flow

### Start Cast

```
castSpell(slotIndex):
  const spell = characterSystem.getMemorizedSpell(slotIndex)
  if not spell: return fail('invalid_slot')
  if characterSystem.getCurrentMP() < spell.manaCost: return fail('invalid_target')   // out of mana
  if combatState.activeCast: return fail('invalid_target')                            // already casting
  if Date.now() < character.memorizedCooldowns[slotIndex]: return fail('invalid_target')

  characterSystem.modifyMP(-spell.manaCost)
  combatState.activeCast = {
    spellId: spell.id,
    slotIndex,
    startedAt: Date.now(),
    completesAt: Date.now() + spell.castTimeMs,
  }
  eventBus.emit(SPELL_CAST_STARTED, { spellId: spell.id, slotIndex, castTimeMs: spell.castTimeMs })
  return okVoid()
```

### Complete Cast

```
completeSpellCast():
  if not combatState.activeCast: return
  const { spellId, slotIndex } = combatState.activeCast
  combatState.activeCast = null
  const spell = dataManager.getSpell(spellId)
  if not spell: return

  // Cooldown
  if spell.cooldownMs > 0:
    character.memorizedCooldowns[slotIndex] = Date.now() + spell.cooldownMs

  resolveSpellEffect(spell)
  eventBus.emit(SPELL_CAST_COMPLETED, { spellId, slotIndex })
  eventBus.emit(COMBAT_SPELL, { casterId: 'player', spellId, targetId: combatState.targetMobInstanceId ?? undefined })
```

### Spell Interruption (Q11 = A: No Interruption)

No interruption logic. Spells always complete once started. The `activeCast` field persists across mob hits.

---

## Spell Effect Resolution

```
resolveSpellEffect(spell):
  const targetMob = worldSystem.getMobInstance(combatState.targetMobInstanceId)
  switch spell.effectType:
    case 'damage':
      if not targetMob: return
      const baseDmg = rand(spell.damageRange.min, spell.damageRange.max)
      const primary = characterSystem.getCharacter().baseStats[classDef.primaryStat]
      const damage = floor(baseDmg + primary / 5 + character.level / 2)
      worldSystem.updateMobHP(targetMob.id, -damage)
      eventBus.emit(COMBAT_HIT, { attackerId: 'player', targetId: targetMob.id, damage })
    case 'heal':
      const heal = rand(spell.healRange.min, spell.healRange.max)
      characterSystem.modifyHP(heal)
    case 'buff':
      const buff: BuffInstance = {
        instanceId: IdGenerator.newId(),
        spellId: spell.id,
        appliedAt: Date.now(),
        expiresAt: Date.now() + (spell.buffDuration ?? 600_000),
        effects: spell.buffEffects ?? [],
      }
      // Q6 = A: Refresh — remove any existing buff with same spellId first
      const existing = characterSystem.getActiveBuffs().find(b => b.spellId === spell.id)
      if existing: characterSystem.removeBuff(existing.instanceId)
      characterSystem.addBuff(buff)
    case 'debuff':
      // For v1.0, debuffs apply to the player like buffs but with negative effects
      // (Mobs don't have a buff store in v1.0; future units may add one)
      break
    case 'summon':
      // Pet system stubbed in v1.0; log only
      Logger.info('Pet summon (stub)', { petType: spell.petType })

  // Recurring tick (HoT/DoT) — Unit 4 v1.0 stub
  if spell.recurringTick:
    Logger.info('Recurring spell effect (stub)', { spellId: spell.id })
```

DoT/HoT mechanics are stubbed in v1.0 — they apply the first tick only as a damage/heal. Full recurring tick system is post-v1.0.

---

## Automation Flow (Q9 = C: 1% XP Conversion)

### AP Earning

`AutomationSystem` subscribes to `XP_GAINED`:

```
subscribe(XP_GAINED, ({ amount, source }) => {
  if source !== 'progression': return       // debt-payment XP doesn't grant AP
  const apEarned = Math.floor(amount * 0.01)
  if apEarned > 0:
    automationState.apBalance += apEarned
    eventBus.emit(AP_GAINED, { amount: apEarned })
})
```

### Ability Purchase

```
purchaseAbility(abilityId):
  if automationState.unlockedAbilities.includes(abilityId): return fail('invalid_target')
  const def = abilityDefinitions[abilityId]
  if not def: return fail('invalid_target')
  if characterSystem.getCurrentLevel() < def.levelRequirement: return fail('level_too_low')
  for prereq in def.prerequisites:
    if not automationState.unlockedAbilities.includes(prereq): return fail('invalid_target')
  if automationState.apBalance < def.apCost: return fail('no_points_available')

  automationState.apBalance -= def.apCost
  automationState.unlockedAbilities.push(abilityId)
  Logger.info('Automation ability purchased', { abilityId })
  eventBus.emit(AUTOMATION_ABILITY_PURCHASED, { abilityId })
  eventBus.emit(SAVE_REQUESTED, {})
  return okVoid()
```

### Camp Script Toggle (Q10 = A: Toggle Button)

```
toggleCampScript():
  if not automationState.unlockedAbilities.includes(CAMP_SCRIPT): return fail('invalid_target')
  // CAMP_SCRIPT requires AUTO_ATTACK + AUTO_PULL + AUTO_REST; checked via prerequisites at purchase time
  automationState.campScriptActive = !automationState.campScriptActive
  eventBus.emit(CAMP_SCRIPT_TOGGLED, { active: automationState.campScriptActive })
  return okVoid()
```

### Automation Tick

Each combat tick (250ms loop) checks campScriptActive. When `true`, the system runs the loop:

```
runAutomationTick():
  if not automationState.campScriptActive: return
  if not combatState.inCombat:
    // Auto-Pull: pick a target from active mobs and engage
    if automationState.unlockedAbilities.includes(AUTO_PULL):
      const mobs = worldSystem.getActiveMobs()
      if mobs.length > 0:
        startCombat(mobs[0].id)
        return
  else:
    // Auto-Rest: if HP < 50% and out of combat, do nothing (regen handles it)
    // In combat, mana low → mob disengage logic (stub for v1.0)
    // Auto-Attack: melee swings happen normally; no extra action
    // Cast highest-tier memorized damage spell if mana allows
    if automationState.unlockedAbilities.includes(AUTO_ATTACK):
      tryAutoCastBestSpell()

  // Auto-Loot: handled by deliverLoot already (Unit 3 auto-loots if room)
  // Auto-Sell: stubbed for v1.0 (would auto-vendor items below a rarity threshold; needs vendor UI from Unit 5)

tryAutoCastBestSpell():
  if combatState.activeCast: return
  const c = characterSystem.getCharacter()
  for slot from 0 to 8:
    const spell = characterSystem.getMemorizedSpell(slot)
    if not spell: continue
    if spell.effectType !== 'damage': continue
    if c.currentMP < spell.manaCost: continue
    if Date.now() < c.memorizedCooldowns[slot]: continue
    castSpell(slot)
    return
```

---

## Death Modal Flow (Q7 = B)

```
On COMBAT_PLAYER_DIED event (emitted by CharacterSystem.applyDeathPenalty):
  Show death modal: "You have died. Press OK to respawn."
  When user clicks OK:
    characterSystem.respawn()             // Unit 2 method (restores HP/MP, clears isDead)
    worldSystem.enterZone(zoneEntranceId) // respawn at zone entrance (currently same zone)
    hide modal
```

The death modal is a DOM overlay similar to GameErrorOverlay (Unit 1 pattern). Created in Unit 5 (UI System) but invoked from Unit 4 via a simple shared DOM helper.

---

## Tick Wiring

CombatEngine has its own `setInterval` (250ms). It's started/stopped by `GameManager.startWorld()` / `stopWorld()` alongside the WorldSystem tick.

```
startTick(): void
stopTick(): void
```

Inside the tick:
1. `attackTick()` — handles spell completion and player/mob swings
2. `runAutomationTick()` — if camp script active

The 1-second world tick (Unit 3) and 250ms combat tick run independently.

---

## Persistence

CombatEngine: no state persisted (combat resets on load — Q10 from Unit 3 implies fresh zone on load, so dead combat is fine).

AutomationSystem persists: `apBalance`, `unlockedAbilities`, `campScriptActive`, `totalKills`.
