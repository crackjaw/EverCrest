import { describe, it } from 'vitest';
import fc from 'fast-check';
import { COMBAT_LOG_CAPACITY, COMBAT_LOG_VISIBLE_LIMIT, CombatLogModel } from '@/ui/panels/CombatLogModel';
import { defaultCombatLogFilters, type CombatLogCategory } from '@/data/types';

const CATEGORIES: CombatLogCategory[] = [
  'hits_to_mob', 'hits_from_mob', 'miss_by_you', 'miss_by_mob',
  'spell_cast', 'spell_hit', 'loot', 'xp', 'system',
];

describe('CombatLogModel — properties', () => {
  it('PBT-03: buffer size never exceeds COMBAT_LOG_CAPACITY', () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...CATEGORIES), { maxLength: 1500 }), (sequence) => {
        const model = new CombatLogModel();
        for (const cat of sequence) model.push(cat, 'x');
        return model.size <= COMBAT_LOG_CAPACITY;
      }),
      { numRuns: 100 },
    );
  });

  it('PBT-03: getVisible never exceeds COMBAT_LOG_VISIBLE_LIMIT', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1500 }), (n) => {
        const model = new CombatLogModel();
        for (let i = 0; i < n; i++) model.push('system', `msg ${i}`);
        return model.getVisible(defaultCombatLogFilters()).length <= COMBAT_LOG_VISIBLE_LIMIT;
      }),
      { numRuns: 100 },
    );
  });
});
