import { describe, expect, it } from 'vitest';
import { COMBAT_LOG_CAPACITY, CombatLogModel, shouldShowMessage } from '@/ui/panels/CombatLogModel';
import { defaultCombatLogFilters } from '@/data/types';

describe('CombatLogModel', () => {
  it('caps at COMBAT_LOG_CAPACITY entries', () => {
    const model = new CombatLogModel();
    for (let i = 0; i < COMBAT_LOG_CAPACITY + 100; i++) {
      model.push('system', `msg ${i}`);
    }
    expect(model.size).toBe(COMBAT_LOG_CAPACITY);
  });

  it('getVisible returns up to 200 entries', () => {
    const model = new CombatLogModel();
    for (let i = 0; i < 500; i++) model.push('system', `msg ${i}`);
    const visible = model.getVisible(defaultCombatLogFilters());
    expect(visible.length).toBe(200);
    // Last visible should be the latest message
    expect(visible[visible.length - 1]?.text).toBe('msg 499');
  });

  it('filters out disabled categories', () => {
    const model = new CombatLogModel();
    model.push('hits_to_mob', 'hit 1');
    model.push('xp', 'xp 1');
    const filters = defaultCombatLogFilters();
    filters.xp = false;
    const visible = model.getVisible(filters);
    expect(visible.map((e) => e.text)).toEqual(['hit 1']);
  });

  it('clear empties the buffer', () => {
    const model = new CombatLogModel();
    model.push('system', 'x');
    model.clear();
    expect(model.size).toBe(0);
  });
});

describe('shouldShowMessage', () => {
  it('returns true when category filter is on', () => {
    const filters = defaultCombatLogFilters();
    expect(
      shouldShowMessage({ id: '1', timestamp: 0, category: 'hits_to_mob', text: 'x' }, filters),
    ).toBe(true);
  });

  it('returns false when category filter is off', () => {
    const filters = defaultCombatLogFilters();
    filters.hitsToMob = false;
    expect(
      shouldShowMessage({ id: '1', timestamp: 0, category: 'hits_to_mob', text: 'x' }, filters),
    ).toBe(false);
  });
});
