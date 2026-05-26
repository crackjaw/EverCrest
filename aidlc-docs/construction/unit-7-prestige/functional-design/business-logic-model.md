# Unit 7 — Business Logic Model

## Threshold Detection

`CharacterSystem.gainXp` already drives level-ups. After each `LEVEL_UP` event:

```typescript
PrestigeSystem.onLevelUp(newLevel):
  if newLevel >= ASCENSION_LEVEL_THRESHOLD
     AND not prestigeState.thresholdReachedThisLife:
    emit PRESTIGE_THRESHOLD_REACHED
    prestigeState.thresholdReachedThisLife = true  // local flag, NOT serialized
  if newLevel > prestigeState.highestLevelReached:
    prestigeState.highestLevelReached = newLevel
```

The Prestige toolbar button (Q9 = A) becomes interactive only when this flag is true.

---

## Toolbar Layout Reshuffle (Q9 = A)

Today's toolbar (from Unit 5) has 8 buttons: Char, Inv, Spells, Log, Map, Buffs, Target, Settings.

Unit 7 adds a 9th: **Prestige** — hidden by default; appears when `level >= ASCENSION_LEVEL_THRESHOLD`. Settings stays in the 8th slot; Prestige inserts after Target and before Settings.

```
[ Char | Inv | Spells | Log | Map | Buffs | Target | Prestige* | Settings ]
                                                       ^ appears at L50
```

The button uses a distinct color/glow to draw attention when first shown.

---

## Ascension Flow (Q3 = B, Q10 = C — no confirmation)

```
Player clicks Prestige toolbar button
   ↓
PrestigePanel opens (skill tree + Ascend button)
   ↓
Player clicks "Ascend Now" (no confirmation per Q10 = C — destructive button styled red)
   ↓
PrestigeSystem.ascend():
  1. shardsAwarded = floor(currentLevel / 10)      // Q4 = B
  2. prestigeState.ascensionCount += 1
  3. prestigeState.planarShards += shardsAwarded
  4. prestigeState.lifetimeShardsEarned += shardsAwarded
  5. CharacterSystem.resetToInitial()              // Q3 = B: character only
       — wipes level, XP, debt, skills, knownSpells, memorizedSpells, baseStats, currentHP/MP
       — restores class defaults from ClassDefinition JSON
       — applies starterKit if tier > 0 (see "Starter Kit Application")
  6. InventorySystem.resetEquipmentAndContainers()  // Q3 = B: inventory wiped
  7. WorldSystem state preserved:
       — activeZoneId → set to tutorial 'surefall_glade'
       — corpses, mobInstances, respawnTimers, zone unlocks: KEPT (Q3 = B explicitly)
  8. Apply derived prestige effects to character (stat bonus, multipliers)
  9. Scene transition to PrestigeAscensionScene (Q7 = A cutscene)
   ↓
PrestigeAscensionScene plays for ~3 s
   ↓
emit PRESTIGE_ASCENDED { ascensionCount, shardsAwarded, title }
   ↓
Scene transitions to GameScene with player in tutorial zone, freshly leveled to 1
   ↓
Save triggered (SAVE_REQUESTED → debounced save by Unit 6)
```

---

## Starter Kit Application (Q5 = E, starter_kit category)

When `starterKit > 0`, after `InventorySystem.resetEquipmentAndContainers()` but before scene transition:

| Tier | Effect |
|---|---|
| 1 | +5 minor health potions in container 0 |
| 2 | + tier 1 + 5 minor mana potions in container 1 |
| 3 | + tier 2 + 100 copper |
| 4 | + tier 3 + level-1-appropriate starter weapon for class |
| 5+ | + tier 4 + level-appropriate starter armor (cloth/leather/chain/plate per class) |

Item instance IDs generated via Unit 2's IdGenerator. Same approach for tiers 6–10 (escalating gear quality).

---

## Skill Tree Node Definitions

```typescript
const NODES: PrestigeBonusNode[] = [];
for (const category of PRESTIGE_BONUS_CATEGORIES) {
  for (let tier = 1; tier <= 10; tier++) {
    NODES.push({
      id: `${category}_${tier}`,
      category,
      tier,
      baseCost: nodeCost(tier),
      prerequisites:
        tier === 1
          ? []
          : tier === 6
            ? [`${category}_${tier - 1}`, 'xp_multiplier_5'] // cross-branch gate
            : [`${category}_${tier - 1}`],
    });
  }
}
```

Special case for `xp_multiplier_6`: prerequisite is `xp_multiplier_5` plus `stat_bonus_5` instead (otherwise it would require itself).

---

## Purchase Validation

```typescript
PrestigeSystem.purchaseNode(nodeId):
  if node not in NODES → fail('invalid_target')
  if node.id in prestigeState.purchasedNodeIds → fail('already_owned')
  for each prereq in node.prerequisites:
    if prereq not in prestigeState.purchasedNodeIds → fail('prerequisite_unmet')
  if prestigeState.planarShards < node.baseCost → fail('insufficient_shards')

  prestigeState.planarShards -= node.baseCost
  prestigeState.purchasedNodeIds.push(node.id)
  prestigeState.bonusTiers[node.category] = node.tier
  recomputeAndApplyEffects()
  emit PRESTIGE_BONUS_PURCHASED { nodeId, category, tier }
  emit SAVE_REQUESTED
  ok()
```

---

## Effect Application (recomputeAndApplyEffects)

```typescript
function computeEffects(state: PrestigeState): PrestigeBonusEffects {
  return {
    flatStatBonus: state.bonusTiers.stat_bonus,
    xpMultiplier: 1 + 0.05 * state.bonusTiers.xp_multiplier,
    apMultiplier: 1 + 0.05 * state.bonusTiers.ap_multiplier,
    starterKitTier: state.bonusTiers.starter_kit,
  };
}
```

These effects are read by:
- `CharacterSystem.getEffectiveStat(stat)` — adds `flatStatBonus` to the base stat
- `CharacterSystem.gainXp(amount)` — multiplies by `xpMultiplier` before adding
- `AutomationSystem.awardAp(amount)` — multiplies by `apMultiplier` before adding
- `PrestigeSystem.applyStarterKit()` — used during ascension reset

**Hot-application**: after `purchaseNode`, the SystemCharacterSystem re-derives effective stats; live combat continues without restart.

---

## Title Display Integration (Q11 = A)

- `CharacterSheetPanel` renders `fullTitledName(character.name, prestigeState.ascensionCount)` in the header
- `Toolbar` does NOT display the title (kept compact)
- Save metadata (`SlotMetadata.characterName`) continues to store the raw `character.name` — title is a derived display value, not persisted

---

## POP Cutscene (Q7 = A)

`PrestigeAscensionScene extends Phaser.Scene`:
- Phaser scene, not an HTML overlay (consistent with MainMenuScene approach)
- Black background, centered text appearing in sequence:
  - "Your spirit fractures…"
  - "{shards} planar shard{s} crystallize."
  - "You return to walk again."
- Each phrase fades in over 800 ms with a 1.2 s hold; total ~3 s
- ESC skips the remaining phrases
- On scene end, transitions back to GameScene

Audio: AudioManager plays `sfx_ascension` once on scene start (placeholder; asset shipped in v1.0 as a tone or silenced).

---

## Save Integration (Q8 = A)

PrestigeState is part of `SaveData.state.prestige`. No separate localStorage key.

`CURRENT_SAVE_VERSION` bumps from 1 to 2:
- v1 saves have `state.prestige = {}` (empty placeholder)
- v1→v2 migration: `state.prestige = emptyPrestigeState()`
- Migration entry added to `SaveMigrator.MIGRATIONS[1]`
- `SaveDataSchema.snapshot.json` updated to reflect new shape + version 2

Per NFR-U6-INT-04, the snapshot test fires after schema change; the version bump is recorded.

---

## Error Channel

Reuses existing Result + FailureCode; adds these codes:

```typescript
| 'already_owned'
| 'prerequisite_unmet'
| 'insufficient_shards'
| 'threshold_not_reached'
```

`ascend()` returns `Result<AscensionResult>`; `purchaseNode()` returns `Result<void>`.
