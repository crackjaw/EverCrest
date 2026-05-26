# Unit 7 — Business Rules

## Constants Recap

```typescript
ASCENSION_LEVEL_THRESHOLD = 50
SOFT_CAP_TIER = 5
PRESTIGE_BONUS_CATEGORIES = ['stat_bonus', 'xp_multiplier', 'ap_multiplier', 'starter_kit']
POP_ZONE_ID = 'plane_of_power'
```

---

## Rule PRE-01: Ascension Threshold (Q2 = A)

A character may ascend only when `character.level >= ASCENSION_LEVEL_THRESHOLD` (= 50). Below this, `PrestigeSystem.ascend()` returns `fail('threshold_not_reached')` and the Prestige toolbar button is hidden.

---

## Rule PRE-02: Shard Award Formula (Q4 = B)

```typescript
shardsAwarded = Math.floor(character.level / 10)
```

At the minimum trigger (level 50), the player earns **5 Planar Shards**. Higher-level ascensions (if the player keeps grinding past 50 — supported in v1.0) yield more: level 60 → 6 shards, level 80 → 8, etc.

---

## Rule PRE-03: What Ascension Resets (Q3 = B)

On `PrestigeSystem.ascend()`:

| Slice | Behavior |
|---|---|
| `character` (level, XP, debt, stats, skills, spells, HP/MP) | RESET to class defaults |
| `inventory` (equipment, containers, bagContents, copper) | RESET to empty (then starter kit applied if tier > 0) |
| `world.activeZoneId` | RESET to `'surefall_glade'` |
| `world.mobInstances`, `world.corpses`, `world.respawnTimers` | KEPT |
| `world.zoneUnlocks` (if any in WorldState) | KEPT |
| `combat` | RESET (not persisted across sessions anyway) |
| `automation.apBalance` | RESET to 0 |
| `automation.unlockedAbilities` | RESET to empty |
| `automation.totalKills` | RESET to 0 |
| `uiLayout` | KEPT |
| `prestige.ascensionCount` | INCREMENTED |
| `prestige.planarShards` | INCREMENTED by `shardsAwarded` |
| `prestige.purchasedNodeIds`, `prestige.bonusTiers` | KEPT (permanent rewards) |
| `prestige.highestLevelReached` | KEPT |

---

## Rule PRE-04: Node Cost Formula (Q6 = C)

```typescript
function nodeCost(tier: number): number {
  return tier <= SOFT_CAP_TIER ? tier : Math.pow(2, tier - SOFT_CAP_TIER) * SOFT_CAP_TIER;
}
```

Resulting costs:

| Tier | Cost |
|---|---|
| 1 | 1 |
| 2 | 2 |
| 3 | 3 |
| 4 | 4 |
| 5 | 5 |
| 6 | 10 |
| 7 | 20 |
| 8 | 40 |
| 9 | 80 |
| 10 | 160 |

Total to max one category: **315 shards** (~63 ascensions at minimum level 50 yield of 5/ascension).

---

## Rule PRE-05: Prerequisite Enforcement (Q12 = B)

A node is purchasable only when:
1. It is not already in `purchasedNodeIds`
2. Every entry in `node.prerequisites` is in `purchasedNodeIds`
3. `planarShards >= node.baseCost`

Tier-2-through-5 nodes require only the previous tier in the same category.

Tier 6+ nodes require **both**:
- The previous tier in the same category
- `xp_multiplier_5` (cross-branch gate; for the `xp_multiplier_6` node itself the cross-gate is `stat_bonus_5` instead, to avoid self-reference)

---

## Rule PRE-06: Bonus Effect Formulas (Q5 = E)

| Category | Effect Per Tier | Cap (tier 10) |
|---|---|---|
| `stat_bonus` | +1 to every base stat (str/sta/int/wis/agi/dex/cha) | +10 to each |
| `xp_multiplier` | +5 % XP gain | +50 % XP |
| `ap_multiplier` | +5 % AP gain | +50 % AP |
| `starter_kit` | Adds escalating starter gear at next ascension (see business-logic-model.md) | Tier 10 = full starter set + weapon + armor + gold |

Effects stack additively within a category but do not double-dip if applied to derived values (e.g., XP multiplier applies once at gain time, not also on display).

---

## Rule PRE-07: Title Award (Q11 = A)

```typescript
fullTitledName(name, count) = count > 0 ? `${name}, ${ORDINAL_TITLES[Math.min(count, 10)]}` : name
```

Title prefix is derived display data — not persisted in SaveData. Recomputed at render time from `ascensionCount`.

`CharacterSheetPanel` shows it in the header. Combat log, toolbar, target window do NOT (kept concise).

---

## Rule PRE-08: Storage Boundary (Q8 = A)

PrestigeState lives at `SaveData.state.prestige`. No separate localStorage key. Deleting the save slot wipes the prestige progress. This is intentional — prestige is part of the character's identity within the slot.

---

## Rule PRE-09: Save Version Bump

CURRENT_SAVE_VERSION goes from 1 → 2. `SaveMigrator.MIGRATIONS[1]` injects `emptyPrestigeState()` into legacy v1 saves' `state.prestige`. `SaveDataSchema.snapshot.json` is updated.

---

## Rule PRE-10: Toolbar Reveal (Q9 = A)

The Prestige toolbar button is hidden in the DOM until `character.level >= ASCENSION_LEVEL_THRESHOLD`. On reaching the threshold:
- `PRESTIGE_THRESHOLD_REACHED` event fires once (per life)
- Toolbar listens for this event and reveals the button with a brief glow animation
- The button is positioned between Target and Settings (slot 8 of 9)

Once revealed in a given life, the button remains visible until ascension (which resets the character to level 1).

---

## Rule PRE-11: No Confirmation on Ascend (Q10 = C)

The "Ascend Now" button is styled with the danger class (red border + warning icon) but has NO confirmation dialog. Players are trusted; ascension is an intentional act. A misclick reset is acceptable trade-off for low-friction prestige loops.

---

## Rule PRE-12: POP Cutscene (Q7 = A)

`PrestigeAscensionScene` is a Phaser scene played after PrestigeSystem mutates state but before returning control to GameScene. The scene:
- Lasts ~3 s with 3 fade-in text phrases
- ESC skips remaining phrases
- Cannot be interacted with otherwise (no input map)
- Plays `sfx_ascension` once on entry
- Emits `PRESTIGE_POP_ENTERED` on enter, `PRESTIGE_POP_EXITED` on exit

---

## Rule PRE-13: Skill Tree Layout

The skill tree renders in `PrestigePanel` as 4 vertical columns (one per category) × 10 rows (one per tier). Locked tiers (prerequisites unmet) render dimmed; affordable tiers (all prereqs met AND enough shards) render lit; owned tiers render with a checkmark.

Cross-branch prerequisite for tier 6+ shows as a horizontal dotted connector from `xp_multiplier_5` (or `stat_bonus_5` for `xp_multiplier_6`).

---

## Rule PRE-14: Effect Hot-Application

After `purchaseNode` succeeds:
1. `prestigeState` updates
2. `PrestigeSystem.recomputeAndApplyEffects()` runs
3. `CharacterSystem.recomputeEffectiveStats()` is called — combat stats refresh mid-fight
4. `SAVE_REQUESTED` fires (debounced save)

The player sees their character sheet stats update instantly.

---

## Verification

| Rule | Test |
|---|---|
| PRE-01 | `ascend()` before level 50 → fail('threshold_not_reached') |
| PRE-02 | At level 50 → 5 shards; at level 100 → 10 shards |
| PRE-03 | After ascend: character level = 1; copper = 0; world.respawnTimers preserved |
| PRE-04 | nodeCost(1) = 1; nodeCost(5) = 5; nodeCost(6) = 10; nodeCost(10) = 160 |
| PRE-05 | Tier 2 purchase blocked without tier 1; tier 6 blocked without xp_multiplier_5 |
| PRE-06 | xp_multiplier tier 5 → `gainXp(100)` adds 125; stat_bonus tier 3 → `getEffectiveStat('str')` adds 3 |
| PRE-07 | titleForAscensionCount(2) = 'the Twice-Born'; titleForAscensionCount(99) = 'the Planar' |
| PRE-08 | Deleting save slot wipes prestige progress |
| PRE-09 | v1 save loads with prestige = emptyPrestigeState(); saveVersion advances to 2 |
| PRE-10 | Toolbar prestige button hidden at level 49; revealed at level 50 |
| PRE-11 | No confirmation modal between click and reset |
| PRE-12 | PrestigeAscensionScene plays after ascend, before GameScene resumes |
| PRE-13 | PrestigePanel shows 4×10 grid; tier 1 always lit if shards available |
| PRE-14 | After purchase, character sheet shows updated stat without panel reopen |
