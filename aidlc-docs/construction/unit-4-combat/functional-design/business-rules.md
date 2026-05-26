# Unit 4 — Business Rules

## Constants

```typescript
export const ATTACK_LOOP_TICK_MS = 250;
export const UNARMED_DELAY_MS = 4000;
export const UNARMED_DAMAGE = { min: 1, max: 2 };
export const MOB_DEFAULT_DELAY_MS = 3000;       // mobs swing every 3s
export const XP_TO_AP_CONVERSION_RATE = 0.01;   // Q9 = C
export const XP_REWARD_MIN_MULTIPLIER = 0.5;    // Q5 = B clamp lower
export const XP_REWARD_MAX_MULTIPLIER = 2.5;    // Q5 = B clamp upper
export const HIT_CHANCE_FLOOR = 0.10;
export const HIT_CHANCE_CEILING = 0.95;
```

---

## Rule COMBAT-01: Player Hit Chance (Q2 = C, EQ-style)

```typescript
function calculatePlayerHitChance(attackerSkill: number, defenderAC: number): number {
  const raw = 0.85 + attackerSkill / 200 - defenderAC / (defenderAC + 100);
  return Math.max(HIT_CHANCE_FLOOR, Math.min(HIT_CHANCE_CEILING, raw));
}
```

**Verification**:
- Result always in `[HIT_CHANCE_FLOOR, HIT_CHANCE_CEILING]`
- Monotonically non-decreasing in `attackerSkill`
- Monotonically non-increasing in `defenderAC`

**Sample values**:

| attackerSkill | defenderAC | hitChance |
|---|---|---|
| 0 | 0 | 0.85 |
| 100 | 50 | 0.85 + 0.50 − 0.33 = 0.95 (capped) |
| 50 | 100 | 0.85 + 0.25 − 0.50 = 0.60 |
| 0 | 200 | 0.85 + 0 − 0.67 = 0.18 |
| 0 | 1000 | 0.85 + 0 − 0.91 = 0.10 (floored) |

---

## Rule COMBAT-02: Melee Damage (Q3 = B)

```typescript
function calculateMeleeDamage(
  weaponDef: ItemDefinition | null,
  attackerStr: number,
  weaponSkill: number,
): number {
  const weaponRange = weaponDef?.damage ?? UNARMED_DAMAGE;
  const base = weaponRange.min + Math.floor(Math.random() * (weaponRange.max - weaponRange.min + 1));
  const strBonus = Math.floor(attackerStr / 10);
  const skillBonus = Math.floor(weaponSkill / 20);
  return Math.max(1, base + strBonus + skillBonus);
}
```

**Verification**:
- `damage >= 1` always (encumbered/zero-stat case still hits for 1)
- damage monotonically non-decreasing in STR and skill (over many rolls; per-roll random)

---

## Rule COMBAT-03: Spell Damage (Q4 = C)

```typescript
function calculateSpellDamage(
  spell: SpellDefinition,
  primaryStatValue: number,
  characterLevel: number,
): number {
  if (!spell.damageRange) return 0;
  const span = spell.damageRange.max - spell.damageRange.min + 1;
  const base = spell.damageRange.min + Math.floor(Math.random() * span);
  const statBonus = Math.floor(primaryStatValue / 5);
  const levelBonus = Math.floor(characterLevel / 2);
  return Math.max(1, base + statBonus + levelBonus);
}
```

**Verification**:
- `damage >= 1` for any damage spell
- damage monotonically non-decreasing in primary stat and level

---

## Rule COMBAT-04: Heal Amount

```typescript
function calculateHeal(spell: SpellDefinition, primaryStatValue: number): number {
  if (!spell.healRange) return 0;
  const span = spell.healRange.max - spell.healRange.min + 1;
  const base = spell.healRange.min + Math.floor(Math.random() * span);
  const statBonus = Math.floor(primaryStatValue / 8);
  return Math.max(1, base + statBonus);
}
```

---

## Rule COMBAT-05: XP Reward Scaling (Q5 = B)

```typescript
function calculateXPReward(
  mobLevel: number,
  playerLevel: number,
  baseXP: number,
): number {
  const diff = mobLevel - playerLevel;
  const rawMultiplier = 1 + diff * 0.05;
  const multiplier = Math.max(
    XP_REWARD_MIN_MULTIPLIER,
    Math.min(XP_REWARD_MAX_MULTIPLIER, rawMultiplier),
  );
  return Math.max(1, Math.floor(baseXP * multiplier));
}
```

**Sample values** (mob baseXP = 100):

| mobLevel − playerLevel | multiplier | XP |
|---|---|---|
| −30 | 0.5 (clamped) | 50 |
| −10 | 0.5 (clamped at −10×0.05 = −0.5 ⇒ 0.5) | 50 |
| −5 | 0.75 | 75 |
| 0 | 1.0 | 100 |
| 5 | 1.25 | 125 |
| 10 | 1.5 | 150 |
| 30 | 2.5 | 250 |
| 100 | 2.5 (clamped) | 250 |

**Note**: The XP reward formula REPLACES Unit 3's WORLD-04 line that said "use `mobDef.xpReward` directly". `WorldSystem.handleMobDeath` will be updated to call `calculateXPReward` (provided by CombatEngine) before passing to `CharacterSystem.addExperience`. Implementation deferred to Unit 4 code generation.

---

## Rule COMBAT-06: Mob Hit Chance (Player Defender)

```typescript
function calculateMobHitChance(mobLevel: number, playerAC: number): number {
  const mobAttackRating = mobLevel * 10;
  const raw = mobAttackRating / (mobAttackRating + playerAC);
  return Math.max(HIT_CHANCE_FLOOR, Math.min(0.85, raw));   // mob ceiling = 0.85 (favors player slightly)
}
```

---

## Rule COMBAT-07: Buff Stacking (Q6 = A: Refresh)

When the same `spellId` is cast twice, the older `BuffInstance` is removed before the new one is added. Net result: only one buff per spellId is active at a time.

```typescript
function applyBuffWithRefresh(characterSystem: CharacterSystem, buff: BuffInstance): void {
  const existing = characterSystem.getActiveBuffs().find((b) => b.spellId === buff.spellId);
  if (existing) characterSystem.removeBuff(existing.instanceId);
  characterSystem.addBuff(buff);
}
```

**Verification (PBT)**:
- After N applications of the same buff: `getActiveBuffs().filter(b => b.spellId === s).length === 1`
- After M applications of N distinct buffs: total active buffs `<= N`

---

## Rule COMBAT-08: Spell Cast Cooldown

Cooldown is enforced via `character.memorizedCooldowns[slotIndex]`. A cast at slot N is rejected (`invalid_target`) if `Date.now() < memorizedCooldowns[N]`. Cooldown applies at cast COMPLETION (not start), preventing fast-fire abuse.

---

## Rule COMBAT-09: Death Penalty Trigger

When `mob attack damage >= currentHP`:
1. `characterSystem.modifyHP(-damage)` reduces HP to 0
2. CombatEngine calls `characterSystem.applyDeathPenalty(killedByMobId)` (Unit 2 method)
3. CharacterSystem emits `COMBAT_PLAYER_DIED`
4. CombatEngine subscribes and calls `endCombat('player_died')`
5. UI shows death modal (Q7 = B)
6. On modal OK: `characterSystem.respawn()` + return to zone entrance

---

## Rule COMBAT-10: AP Earning (Q9 = C)

```typescript
function apFromXP(xpAmount: number): number {
  return Math.floor(xpAmount * XP_TO_AP_CONVERSION_RATE);
}
```

Only XP from `'progression'` source counts. XP from `'debt_payment'` does NOT grant AP (it's recovery, not progression).

**Verification**: After awarding `X` XP from kills (no deaths), `apBalance === Math.floor(X * 0.01)`.

---

## Rule COMBAT-11: AP Cost Table (Q8 = C)

| Ability | AP Cost | Level Req | Prerequisites |
|---|---|---|---|
| `auto_attack` | 10 | 5 | — |
| `auto_pull` | 25 | 10 | `auto_attack` |
| `auto_rest` | 25 | 10 | — |
| `auto_loot` | 15 | 15 | — |
| `auto_sell` | 25 | 20 | `auto_loot` |
| `camp_script` | 75 | 25 | `auto_attack`, `auto_pull`, `auto_rest` |

Stored in `public/data/automation-abilities.json`. Validated by `AutomationAbilitiesSchema`.

---

## Rule COMBAT-12: Camp Script Activation Guard

`toggleCampScript()` can only succeed if `camp_script` is unlocked. The purchase-time check ensures `auto_attack`, `auto_pull`, `auto_rest` are also unlocked (prerequisite chain). So `campScriptActive === true` implies all four are owned.

---

## Rule COMBAT-13: Combat Tick Granularity (Q1 = C)

The combat loop runs at `ATTACK_LOOP_TICK_MS = 250` ms. Per-weapon `damage.delayMs` drives actual swing timing:
- Weapon with `delayMs: 3000` → ~1 swing per 3s (at most 1 swing per loop tick; ~12 ticks per swing)
- Weapon with `delayMs: 4000` → ~1 swing per 4s
- Weapon timing precision: ±250ms (one loop tick)

Mob swings use a default `MOB_DEFAULT_DELAY_MS = 3000` (per-mob `damageRange.delayMs` is on items, not mobs — mobs use the global default for v1.0).

---

## Rule COMBAT-14: Cast Timing Precision

Spell casts complete on the first tick where `Date.now() >= activeCast.completesAt`. Precision is the same ±250ms as swings.

For a 2000ms cast: actual completion happens within `[2000, 2250]`ms after start. Acceptable for an idle game.

---

## Rule COMBAT-15: Damage Type Resistances (Stub)

v1.0 does NOT implement damage-type resistances. All damage types deal full damage. The `damageType` field on spells is informational (for UI flavor and Unit 5 visual effects).

Post-v1.0: each mob would gain a resistance table; CombatEngine would multiply incoming damage by `(1 - resistance[damageType])`.

---

## Verification (PBT and Unit Tests)

| Rule | PBT Property |
|---|---|
| COMBAT-01 | hit chance always in `[HIT_CHANCE_FLOOR, HIT_CHANCE_CEILING]`; monotonic in skill (over 1000 samples) |
| COMBAT-02 | damage >= 1; monotonic in STR (averaged over 1000 rolls) |
| COMBAT-03 | spell damage >= 1; monotonic in primaryStat and level |
| COMBAT-05 | xp reward multiplier always in `[0.5, 2.5]`; monotonic in mobLevel − playerLevel |
| COMBAT-06 | mob hit chance always in `[0.10, 0.85]` |
| COMBAT-07 | refresh produces exactly 1 active buff per spellId after N applications |
| COMBAT-10 | apEarned <= xpAmount * 0.01 always |
| COMBAT-11 | purchase guard rejects when prerequisites missing |
| COMBAT-12 | campScriptActive implies all 4 abilities owned |
