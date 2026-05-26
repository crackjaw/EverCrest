import type { PrestigeBonusCategory } from '@/data/constants/PrestigeConstants';

export type { PrestigeBonusCategory };

export interface PrestigeBonusNode {
  id: string;
  category: PrestigeBonusCategory;
  tier: number;
  baseCost: number;
  prerequisites: string[];
}

export interface PrestigeState {
  ascensionCount: number;
  planarShards: number;
  lifetimeShardsEarned: number;
  bonusTiers: Record<PrestigeBonusCategory, number>;
  purchasedNodeIds: string[];
  highestLevelReached: number;
}

export interface PrestigeBonusEffects {
  flatStatBonus: number;
  xpMultiplier: number;
  apMultiplier: number;
  starterKitTier: number;
}

export interface PrestigeTelemetry {
  ascensionCount: number;
  lifetimeShardsEarned: number;
  purchasedNodeCount: number;
  highestSingleAscensionYield: number;
  msSinceLastAscension: number | null;
}

export interface AscensionResult {
  shardsAwarded: number;
  newAscensionCount: number;
  title: string;
}

export const ORDINAL_TITLES = [
  '',
  'the Reborn',
  'the Twice-Born',
  'the Thrice-Born',
  'the Fourfold',
  'the Fivefold',
  'the Ascendant',
  'the Elevated',
  'the Empyreal',
  'the Eternal',
  'the Planar',
] as const;

export function titleForAscensionCount(count: number): string {
  if (count <= 0) return '';
  const idx = Math.min(count, ORDINAL_TITLES.length - 1);
  return ORDINAL_TITLES[idx] ?? '';
}

export function fullTitledName(characterName: string, ascensionCount: number): string {
  const title = titleForAscensionCount(ascensionCount);
  return title ? `${characterName}, ${title}` : characterName;
}

export function emptyPrestigeState(): PrestigeState {
  return {
    ascensionCount: 0,
    planarShards: 0,
    lifetimeShardsEarned: 0,
    bonusTiers: {
      stat_bonus: 0,
      xp_multiplier: 0,
      ap_multiplier: 0,
      starter_kit: 0,
    },
    purchasedNodeIds: [],
    highestLevelReached: 1,
  };
}

export function emptyEffects(): PrestigeBonusEffects {
  return {
    flatStatBonus: 0,
    xpMultiplier: 1,
    apMultiplier: 1,
    starterKitTier: 0,
  };
}
