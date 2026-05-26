import { describe, it } from 'vitest';
import fc from 'fast-check';
import {
  HIT_CHANCE_CEILING,
  HIT_CHANCE_FLOOR,
  XP_REWARD_MAX_MULTIPLIER,
  XP_REWARD_MIN_MULTIPLIER,
  apFromXP,
  calculateMeleeDamage,
  calculateMobHitChance,
  calculatePlayerHitChance,
  calculateSpellDamage,
  calculateXPReward,
} from '@/systems/combat/Formulas';
import { SpellEffectType, SpellTargetType, type SpellDefinition } from '@/data/types';

const damageSpell: SpellDefinition = {
  id: 'test',
  name: 'Test',
  description: '',
  levelRequired: 1,
  classRestrictions: ['magician'],
  manaCost: 10,
  castTimeMs: 1500,
  cooldownMs: 0,
  effectType: SpellEffectType.DAMAGE,
  targetType: SpellTargetType.ENEMY,
  damageRange: { min: 10, max: 30 },
  damageType: 'fire',
  spriteKey: 's',
};

describe('Combat formulas — properties (500 runs for combat-critical)', () => {
  it('PBT-03: hit chance always in [HIT_CHANCE_FLOOR, HIT_CHANCE_CEILING]', () => {
    fc.assert(
      fc.property(fc.nat({ max: 1000 }), fc.nat({ max: 1000 }), (skill, ac) => {
        const c = calculatePlayerHitChance(skill, ac);
        return c >= HIT_CHANCE_FLOOR && c <= HIT_CHANCE_CEILING;
      }),
      { numRuns: 500 },
    );
  });

  it('PBT-03: mob hit chance always in [HIT_CHANCE_FLOOR, MOB_HIT_CHANCE_CEILING]', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 60 }),
        fc.nat({ max: 1000 }),
        (mobLevel, playerAC) => {
          const c = calculateMobHitChance(mobLevel, playerAC);
          return c >= HIT_CHANCE_FLOOR && c <= 0.85;
        },
      ),
      { numRuns: 500 },
    );
  });

  it('PBT-03: melee damage always >= 1', () => {
    fc.assert(
      fc.property(
        fc.nat({ max: 500 }),
        fc.nat({ max: 300 }),
        fc.float({ min: 0, max: 1, noNaN: true }),
        (str, skill, rng) => {
          const damage = calculateMeleeDamage(null, str, skill, () => rng);
          return damage >= 1;
        },
      ),
      { numRuns: 500 },
    );
  });

  it('PBT-03: spell damage always >= 1', () => {
    fc.assert(
      fc.property(
        fc.nat({ max: 500 }),
        fc.integer({ min: 1, max: 60 }),
        fc.float({ min: 0, max: 1, noNaN: true }),
        (primaryStat, level, rng) => {
          const damage = calculateSpellDamage(damageSpell, primaryStat, level, () => rng);
          return damage >= 1;
        },
      ),
      { numRuns: 500 },
    );
  });

  it('PBT-03: XP reward multiplier always in [MIN, MAX]', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 60 }),
        fc.integer({ min: 1, max: 60 }),
        fc.nat({ max: 100_000 }),
        (mobLevel, playerLevel, baseXP) => {
          if (baseXP === 0) return true;
          const xp = calculateXPReward(mobLevel, playerLevel, baseXP);
          const minXP = Math.max(1, Math.floor(baseXP * XP_REWARD_MIN_MULTIPLIER));
          const maxXP = Math.max(1, Math.floor(baseXP * XP_REWARD_MAX_MULTIPLIER));
          return xp >= minXP && xp <= maxXP;
        },
      ),
      { numRuns: 500 },
    );
  });

  it('PBT-03: XP reward is monotonically non-decreasing in (mobLevel - playerLevel)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 60 }), fc.integer({ min: -30, max: 30 }), (playerLevel, diff) => {
        const mobLevel = Math.max(1, Math.min(60, playerLevel + diff));
        const nextMobLevel = Math.max(1, Math.min(60, mobLevel + 1));
        return calculateXPReward(nextMobLevel, playerLevel, 100) >= calculateXPReward(mobLevel, playerLevel, 100);
      }),
      { numRuns: 500 },
    );
  });

  it('PBT-10 (COMBAT-10): apFromXP returns floor(xp * 0.01) for positive inputs', () => {
    fc.assert(
      fc.property(fc.nat({ max: 1_000_000 }), (xp) => {
        return apFromXP(xp) === Math.floor(xp * 0.01);
      }),
      { numRuns: 500 },
    );
  });
});
