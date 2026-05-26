# Unit 2 — Business Logic Model

## Level-Up Flow

Called from `CharacterSystem.addExperience(amount)`. Amounts may come from combat kills, quest turn-ins, or admin commands.

```
addExperience(rawAmount):
  if rawAmount <= 0: return null

  amount = rawAmount

  // Step 1: pay down debt first (Pattern from Q2 answer A)
  if character.experienceDebt > 0:
    debtPaid = min(character.experienceDebt, amount)
    character.experienceDebt -= debtPaid
    amount -= debtPaid
    eventBus.emit(XP_GAINED, { amount: debtPaid, source: 'debt_payment' })
    if amount === 0: return null     // entire gain went to debt

  // Step 2: apply remaining XP toward next level
  character.experience += amount
  eventBus.emit(XP_GAINED, { amount, source: 'progression' })

  // Step 3: detect level-up (chain if XP is enough for multiple levels)
  let levelUpResult = null
  while character.level < MAX_LEVEL and character.experience >= xpToNext(character.level):
    character.experience -= xpToNext(character.level)
    const oldLevel = character.level
    character.level += 1
    applyLevelUp()
    eventBus.emit(LEVEL_UP, { oldLevel, newLevel: character.level })
    levelUpResult = { oldLevel, newLevel: character.level }

  return levelUpResult

applyLevelUp():
  def = dataManager.getClass(character.classId)
  // Award fixed HP / MP from class definition
  // (Stats are NOT auto-incremented; player gets unallocated points instead — Q3 answer B)
  character.unallocatedStatPoints += 3

  // Recalculate derived stats (HP/MP cap may rise from level scaling)
  const newMaxHP = computeMaxHP(character)
  const newMaxMP = computeMaxMP(character)
  // Heal-on-level-up bonus: full restore on level up (quality-of-life)
  character.currentHP = newMaxHP
  character.currentMP = newMaxMP
```

---

## Stat Allocation Flow

Player allocates points from UI (Unit 5 Character Sheet Panel).

```
allocateStatPoint(stat: CharacterStat):
  if character.unallocatedStatPoints <= 0:
    throw new Error('No unallocated stat points available')
  character.baseStats[stat] += 1
  character.unallocatedStatPoints -= 1
  eventBus.emit(STAT_CHANGED, { stat })
  recalculateDerivedStats()
```

**Bulk allocation API** for UI convenience:
```
allocateStatPoints(allocations: Partial<Record<CharacterStat, number>>):
  total = sum(allocations.values())
  if total > character.unallocatedStatPoints: throw
  for each [stat, amount] in allocations:
    character.baseStats[stat] += amount
  character.unallocatedStatPoints -= total
  eventBus.emit(STAT_CHANGED, { stat: 'multiple' })
  recalculateDerivedStats()
```

---

## Equip Flow (Q6 answer C)

```
equip(itemInstanceId, targetSlot):
  item = locateInBagsOrEquipment(itemInstanceId)
  if not item: throw new Error('Item not found')
  def = dataManager.getItem(item.definitionId)

  // Step 1: validate class restrictions
  if def.classRestrictions.length > 0 and not def.classRestrictions.includes(character.classId):
    return { ok: false, reason: 'class_restricted' }

  // Step 2: validate level
  if character.level < def.levelRequirement:
    return { ok: false, reason: 'level_too_low' }

  // Step 3: validate target slot matches item slot
  if def.slot !== targetSlot and not (def.slot === 'inventory' and targetSlot === 'bags'):
    return { ok: false, reason: 'slot_mismatch' }

  // Step 4: armor-type restriction (per class)
  if def.itemType === 'armor':
    const classDef = dataManager.getClass(character.classId)
    if not classDef.armorRestrictions.includes(def.armorType):
      return { ok: false, reason: 'armor_type_restricted' }

  // Step 5: weapon-type restriction (per class)
  if def.itemType === 'weapon':
    const classDef = dataManager.getClass(character.classId)
    if not classDef.weaponRestrictions.includes(def.weaponType):
      return { ok: false, reason: 'weapon_type_restricted' }

  // Step 6: 2H weapon takes both Primary and Secondary slots
  if def.weaponType === '2h_blunt' or def.weaponType === '2h_slashing':
    if equipment[SECONDARY]: unequip(SECONDARY)            // moves to bags
    equip-into-primary(item)
  elif targetSlot === SECONDARY:
    const currentPrimary = equipment[PRIMARY]
    if currentPrimary and is2H(currentPrimary):
      unequip(PRIMARY)
    equip-into-secondary(item)
  else:
    if equipment[targetSlot]: unequip(targetSlot)          // moves existing item to bags
    equipment[targetSlot] = item

  // Step 7: encumbrance check (Q7 answer A) — warn but don't block equip
  if totalWeight() > maxCarryWeight():
    Logger.info('Character is encumbered after equip')

  recalculateDerivedStats()
  return { ok: true }
```

---

## Unequip Flow

```
unequip(slot):
  item = equipment[slot]
  if not item: return null

  if findFirstNullBagIndex() === -1:
    return { ok: false, reason: 'inventory_full' }

  bags[findFirstNullBagIndex()] = item
  delete equipment[slot]
  recalculateDerivedStats()
  return { ok: true, item }
```

---

## Spell Memorization Flow (Q5 answer A)

```
memorizeSpell(spellId, slotIndex):
  if combatEngine.isInCombat():
    return { ok: false, reason: 'in_combat' }
  if slotIndex < 0 or slotIndex >= 9: return { ok: false, reason: 'invalid_slot' }
  if not character.knownSpells.includes(spellId): return { ok: false, reason: 'spell_unknown' }

  const spell = dataManager.getSpell(spellId)
  if not spell.classRestrictions.includes(character.classId):
    return { ok: false, reason: 'class_restricted' }
  if character.level < spell.levelRequired:
    return { ok: false, reason: 'level_too_low' }

  character.memorizedSpells[slotIndex] = spellId
  character.memorizedCooldowns[slotIndex] = 0    // reset cooldown when newly memorized
  return { ok: true }

unmemorizeSpell(slotIndex):
  if combatEngine.isInCombat():
    return { ok: false, reason: 'in_combat' }
  character.memorizedSpells[slotIndex] = null
  character.memorizedCooldowns[slotIndex] = 0
  return { ok: true }
```

**Note**: Casting a spell (Unit 4) uses `memorizedCooldowns[slotIndex]` to enforce cooldowns. Memorization is not affected by cooldowns; only casting is.

---

## Death and Respawn Flow (Q2 answer A, Q10 answer A)

```
onPlayerDied(killedByMobId?):
  if character.isDead: return
  character.isDead = true
  character.currentHP = 0

  // Accrue XP debt = 10% of current level's XP-to-next
  const debt = floor(0.10 * xpToNext(character.level))
  character.experienceDebt += debt

  character.lastDeath = {
    diedAt: new Date().toISOString(),
    zoneId: worldState.activeZoneId,
    killedByMobId,
    debtAdded: debt,
  }

  eventBus.emit(COMBAT_PLAYER_DIED, { killedByMobId })

respawnAtZoneEntrance():
  character.isDead = false
  character.currentHP = computeMaxHP(character)
  character.currentMP = computeMaxMP(character)
  // No gear loss (Q10 answer A); no zone change (zone-entrance teleport happens
  // when Unit 3 WorldSystem implements it; for now respawn happens in-place)
```

---

## Continuous Regeneration (Q9 answer B)

```
tick():   // called every 1000ms by WorldSystem
  if character.isDead: return
  const maxHP = computeMaxHP(character)
  const maxMP = computeMaxMP(character)
  character.currentHP = min(maxHP, character.currentHP + computeHPRegen(character))
  if classDef.manaUser:
    character.currentMP = min(maxMP, character.currentMP + computeMPRegen(character))
```

Regen rates (see business-rules.md): fast continuous rates regardless of stance. The `meditation` field on `ClassDefinition` is informational only for v1.0.

---

## Stat Recalculation

Triggered by: equip/unequip, level-up, stat allocation, buff apply/expire (Unit 4).

```
recalculateDerivedStats():
  const newMaxHP = computeMaxHP(character)
  const newMaxMP = computeMaxMP(character)
  // Clamp current values without forcing them to max
  character.currentHP = min(character.currentHP, newMaxHP)
  character.currentMP = min(character.currentMP, newMaxMP)
  eventBus.emit(STAT_CHANGED, { stat: 'derived' })
```

---

## Skill Progression (Q8 answer A)

Skill values increase on use (skill-ups happen as a side-effect of attacks/casts; Unit 4 calls into Unit 2).

```
practiceSkill(skillId):
  if not character.skills[skillId]: character.skills[skillId] = 1
  const current = character.skills[skillId]
  const cap = skillCap(character.classId, skillId, character.level)
  if current >= cap: return false                // can't improve past cap
  // Diminishing chance to skill up as you approach cap
  const upChance = max(0.02, 0.5 - (current / cap) * 0.48)
  if Math.random() < upChance:
    character.skills[skillId] += 1
    return true
  return false
```
