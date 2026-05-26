import { describe, expect, it } from 'vitest';
import {
  STAT_SOFTCAP,
  computeDeathDebt,
  computeHPRegen,
  computeMPRegen,
  effectiveStat,
  xpToNext,
} from '@/systems/character/Formulas';
import type { ClassDefinition } from '@/data/types';

const warriorDef: ClassDefinition = {
  id: 'warrior',
  name: 'Warrior',
  description: '',
  baseStats: { str: 75, sta: 80, int: 60, wis: 65, agi: 70, dex: 70, cha: 65 },
  hitPointsPerLevel: 14,
  manaPerLevel: 0,
  primaryStat: 'str' as ClassDefinition['primaryStat'],
  manaUser: false,
  pureCaster: false,
  meleeCapable: true,
  armorRestrictions: ['cloth', 'leather', 'chain', 'plate'],
  weaponRestrictions: [],
  meditation: false,
  startingSpells: [],
  startingSkills: [],
};

describe('Formulas', () => {
  it('xpToNext is strictly monotonic over levels (1..MAX_LEVEL-1)', () => {
    // xpToNext returns 0 at MAX_LEVEL by design; compare only over the growing range
    for (let l = 1; l < 59; l++) {
      expect(xpToNext(l + 1)).toBeGreaterThan(xpToNext(l));
    }
  });

  it('xpToNext returns 0 at level 60+', () => {
    expect(xpToNext(60)).toBe(0);
    expect(xpToNext(61)).toBe(0);
  });

  it('effectiveStat is identity below softcap', () => {
    for (let s = 0; s <= STAT_SOFTCAP; s++) {
      expect(effectiveStat(s)).toBe(s);
    }
  });

  it('effectiveStat halves contributions above softcap', () => {
    expect(effectiveStat(STAT_SOFTCAP + 2)).toBe(STAT_SOFTCAP + 1);
    expect(effectiveStat(STAT_SOFTCAP + 100)).toBe(STAT_SOFTCAP + 50);
  });

  it('computeHPRegen is always at least 1', () => {
    expect(computeHPRegen(0)).toBeGreaterThanOrEqual(1);
    expect(computeHPRegen(100)).toBeGreaterThanOrEqual(2);
    expect(computeHPRegen(1000)).toBe(20);
  });

  it('computeMPRegen returns 0 for non-mana classes', () => {
    expect(computeMPRegen(0, warriorDef)).toBe(0);
    expect(computeMPRegen(100, warriorDef)).toBe(0);
  });

  it('computeDeathDebt is 10% of xpToNext(level)', () => {
    for (let l = 1; l <= 59; l++) {
      const expected = Math.floor(0.1 * xpToNext(l));
      expect(computeDeathDebt(l)).toBe(expected);
    }
  });
});
