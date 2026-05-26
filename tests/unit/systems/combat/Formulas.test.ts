import { describe, expect, it } from 'vitest';
import {
  HIT_CHANCE_FLOOR,
  HIT_CHANCE_CEILING,
  MOB_HIT_CHANCE_CEILING,
  XP_REWARD_MAX_MULTIPLIER,
  XP_REWARD_MIN_MULTIPLIER,
  apFromXP,
  calculateHeal,
  calculateMeleeDamage,
  calculateMobHitChance,
  calculatePlayerHitChance,
  calculateSpellDamage,
  calculateXPReward,
} from '@/systems/combat/Formulas';
import { SpellEffectType, SpellTargetType, type SpellDefinition } from '@/data/types';

describe('Formulas — calculatePlayerHitChance', () => {
  it('clamps to floor when AC dominates', () => {
    expect(calculatePlayerHitChance(0, 100_000)).toBe(HIT_CHANCE_FLOOR);
  });

  it('clamps to ceiling when skill dominates', () => {
    expect(calculatePlayerHitChance(10_000, 0)).toBe(HIT_CHANCE_CEILING);
  });

  it('is monotonically non-decreasing in skill', () => {
    let prev = -1;
    for (let s = 0; s <= 500; s += 25) {
      const c = calculatePlayerHitChance(s, 100);
      expect(c).toBeGreaterThanOrEqual(prev);
      prev = c;
    }
  });
});

describe('Formulas — calculateMobHitChance', () => {
  it('caps at MOB_HIT_CHANCE_CEILING (0.85)', () => {
    expect(calculateMobHitChance(60, 0)).toBeLessThanOrEqual(MOB_HIT_CHANCE_CEILING);
  });

  it('is at least HIT_CHANCE_FLOOR (0.10) with extreme player AC', () => {
    expect(calculateMobHitChance(1, 100_000)).toBe(HIT_CHANCE_FLOOR);
  });
});

describe('Formulas — calculateMeleeDamage', () => {
  it('returns at least 1', () => {
    for (let i = 0; i < 100; i++) {
      expect(calculateMeleeDamage(null, 0, 0)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('Formulas — calculateSpellDamage', () => {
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
    damageRange: { min: 10, max: 20 },
    damageType: 'fire',
    spriteKey: 's',
  };

  it('returns at least 1 with damage range', () => {
    expect(calculateSpellDamage(damageSpell, 0, 1)).toBeGreaterThanOrEqual(1);
  });

  it('returns 0 for spells without damageRange', () => {
    const healSpell: SpellDefinition = {
      ...damageSpell,
      effectType: SpellEffectType.HEAL,
      damageRange: undefined,
      damageType: undefined,
      healRange: { min: 5, max: 10 },
      targetType: SpellTargetType.SELF,
    };
    expect(calculateSpellDamage(healSpell, 0, 1)).toBe(0);
  });
});

describe('Formulas — calculateHeal', () => {
  it('returns 0 when no healRange', () => {
    const spell = { id: 's', name: 'S', description: '', levelRequired: 1, classRestrictions: ['druid'], manaCost: 1, castTimeMs: 1, cooldownMs: 0, effectType: SpellEffectType.HEAL, targetType: SpellTargetType.SELF, spriteKey: 's' } as SpellDefinition;
    expect(calculateHeal(spell, 0)).toBe(0);
  });
});

describe('Formulas — calculateXPReward', () => {
  it('clamps multiplier to MIN', () => {
    expect(calculateXPReward(1, 60, 100)).toBeLessThanOrEqual(Math.floor(100 * XP_REWARD_MIN_MULTIPLIER));
  });

  it('clamps multiplier to MAX', () => {
    expect(calculateXPReward(60, 1, 100)).toBeLessThanOrEqual(Math.floor(100 * XP_REWARD_MAX_MULTIPLIER));
  });

  it('returns at least 1', () => {
    expect(calculateXPReward(60, 1, 0)).toBeGreaterThanOrEqual(1);
  });

  it('is monotonically non-decreasing in (mobLevel - playerLevel)', () => {
    let prev = -1;
    for (let d = -30; d <= 30; d += 5) {
      const xp = calculateXPReward(30 + d, 30, 100);
      expect(xp).toBeGreaterThanOrEqual(prev);
      prev = xp;
    }
  });
});

describe('Formulas — apFromXP', () => {
  it('returns 0 for non-positive XP', () => {
    expect(apFromXP(0)).toBe(0);
    expect(apFromXP(-100)).toBe(0);
  });

  it('returns floor(xp * 0.01)', () => {
    expect(apFromXP(99)).toBe(0);
    expect(apFromXP(100)).toBe(1);
    expect(apFromXP(1500)).toBe(15);
  });
});
