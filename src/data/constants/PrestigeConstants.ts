export const ASCENSION_LEVEL_THRESHOLD = 50;
export const SOFT_CAP_TIER = 5;
export const MAX_TIER = 10;
export const POP_ZONE_ID = 'plane_of_power';

export const PRESTIGE_BONUS_CATEGORIES = [
  'stat_bonus',
  'xp_multiplier',
  'ap_multiplier',
  'starter_kit',
] as const;

export type PrestigeBonusCategory = (typeof PRESTIGE_BONUS_CATEGORIES)[number];

export function nodeCost(tier: number): number {
  if (tier <= SOFT_CAP_TIER) return tier;
  return Math.pow(2, tier - SOFT_CAP_TIER) * SOFT_CAP_TIER;
}
