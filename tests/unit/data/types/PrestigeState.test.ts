import { describe, expect, it } from 'vitest';
import {
  emptyPrestigeState,
  fullTitledName,
  titleForAscensionCount,
} from '@/data/types';

describe('emptyPrestigeState', () => {
  it('initializes all tiers to 0', () => {
    const state = emptyPrestigeState();
    expect(state.ascensionCount).toBe(0);
    expect(state.planarShards).toBe(0);
    expect(state.lifetimeShardsEarned).toBe(0);
    expect(state.bonusTiers.stat_bonus).toBe(0);
    expect(state.bonusTiers.xp_multiplier).toBe(0);
    expect(state.bonusTiers.ap_multiplier).toBe(0);
    expect(state.bonusTiers.starter_kit).toBe(0);
    expect(state.purchasedNodeIds).toEqual([]);
    expect(state.highestLevelReached).toBe(1);
  });
});

describe('titleForAscensionCount', () => {
  it('returns empty for 0 ascensions', () => {
    expect(titleForAscensionCount(0)).toBe('');
  });

  it('returns the reborn for 1', () => {
    expect(titleForAscensionCount(1)).toBe('the Reborn');
  });

  it('returns the twice-born for 2', () => {
    expect(titleForAscensionCount(2)).toBe('the Twice-Born');
  });

  it('caps at the planar for high counts', () => {
    expect(titleForAscensionCount(99)).toBe('the Planar');
  });
});

describe('fullTitledName', () => {
  it('prefixes nothing for 0 ascensions', () => {
    expect(fullTitledName('Aenor', 0)).toBe('Aenor');
  });

  it('appends comma + title for ascensions ≥ 1', () => {
    expect(fullTitledName('Aenor', 1)).toBe('Aenor, the Reborn');
    expect(fullTitledName('Aenor', 3)).toBe('Aenor, the Thrice-Born');
  });
});
