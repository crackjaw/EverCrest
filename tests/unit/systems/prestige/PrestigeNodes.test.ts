import { describe, expect, it } from 'vitest';
import {
  PRESTIGE_NODES,
  findNodeById,
  nodeCost,
  assertDag,
} from '@/systems/prestige/PrestigeNodes';

describe('nodeCost', () => {
  it('linear cost for tiers 1-5', () => {
    expect(nodeCost(1)).toBe(1);
    expect(nodeCost(2)).toBe(2);
    expect(nodeCost(3)).toBe(3);
    expect(nodeCost(4)).toBe(4);
    expect(nodeCost(5)).toBe(5);
  });

  it('exponential cost for tiers 6-10', () => {
    expect(nodeCost(6)).toBe(10);
    expect(nodeCost(7)).toBe(20);
    expect(nodeCost(8)).toBe(40);
    expect(nodeCost(9)).toBe(80);
    expect(nodeCost(10)).toBe(160);
  });
});

describe('PRESTIGE_NODES', () => {
  it('has 40 nodes (4 categories × 10 tiers)', () => {
    expect(PRESTIGE_NODES).toHaveLength(40);
  });

  it('tier 1 nodes have no prerequisites', () => {
    const tier1 = PRESTIGE_NODES.filter((n) => n.tier === 1);
    expect(tier1).toHaveLength(4);
    for (const n of tier1) expect(n.prerequisites).toEqual([]);
  });

  it('tier 6 nodes have cross-branch prerequisite', () => {
    const t6 = PRESTIGE_NODES.filter((n) => n.tier === 6);
    for (const n of t6) {
      expect(n.prerequisites.length).toBe(2);
      // Has previous tier as prereq
      expect(n.prerequisites).toContain(`${n.category}_5`);
      // Has cross-branch prereq
      const crossGate = n.category === 'xp_multiplier' ? 'stat_bonus_5' : 'xp_multiplier_5';
      expect(n.prerequisites).toContain(crossGate);
    }
  });
});

describe('findNodeById', () => {
  it('finds by id', () => {
    const node = findNodeById('stat_bonus_3');
    expect(node?.category).toBe('stat_bonus');
    expect(node?.tier).toBe(3);
  });

  it('returns undefined for unknown id', () => {
    expect(findNodeById('nonexistent_99')).toBeUndefined();
  });
});

describe('assertDag', () => {
  it('does not throw on the current registry', () => {
    expect(() => assertDag()).not.toThrow();
  });
});
