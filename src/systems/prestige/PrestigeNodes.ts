import {
  PRESTIGE_BONUS_CATEGORIES,
  MAX_TIER,
  nodeCost,
  type PrestigeBonusCategory,
} from '@/data/constants/PrestigeConstants';
import type { PrestigeBonusNode } from '@/data/types';

export { nodeCost } from '@/data/constants/PrestigeConstants';

function buildNodes(): PrestigeBonusNode[] {
  const nodes: PrestigeBonusNode[] = [];
  for (const category of PRESTIGE_BONUS_CATEGORIES) {
    for (let tier = 1; tier <= MAX_TIER; tier++) {
      const prerequisites: string[] = [];
      if (tier > 1) prerequisites.push(`${category}_${tier - 1}`);
      // Cross-branch gate at tier 6
      if (tier === 6) {
        prerequisites.push(category === 'xp_multiplier' ? 'stat_bonus_5' : 'xp_multiplier_5');
      }
      nodes.push({
        id: `${category}_${tier}`,
        category,
        tier,
        baseCost: nodeCost(tier),
        prerequisites,
      });
    }
  }
  return nodes;
}

export const PRESTIGE_NODES: readonly PrestigeBonusNode[] = Object.freeze(buildNodes());

export function findNodeById(id: string): PrestigeBonusNode | undefined {
  return PRESTIGE_NODES.find((n) => n.id === id);
}

export function getNodesForCategory(category: PrestigeBonusCategory): PrestigeBonusNode[] {
  return PRESTIGE_NODES.filter((n) => n.category === category);
}

/**
 * Dev-mode-only check: traverses prerequisite chains and ensures the graph is a DAG.
 * Throws on first cycle detected.
 */
export function assertDag(): void {
  const ids = new Set(PRESTIGE_NODES.map((n) => n.id));
  const visited = new Set<string>();
  const stack = new Set<string>();

  function visit(id: string): void {
    if (stack.has(id)) throw new Error(`Prestige prerequisite cycle detected at ${id}`);
    if (visited.has(id)) return;
    stack.add(id);
    const node = PRESTIGE_NODES.find((n) => n.id === id);
    if (node) {
      for (const prereq of node.prerequisites) {
        if (!ids.has(prereq)) throw new Error(`Unknown prerequisite ${prereq} for ${id}`);
        visit(prereq);
      }
    }
    stack.delete(id);
    visited.add(id);
  }

  for (const node of PRESTIGE_NODES) visit(node.id);
}
