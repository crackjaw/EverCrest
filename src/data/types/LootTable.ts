export interface LootTable {
  id: string;
  guaranteedDrops: { itemId: string; quantity: number }[];
  randomDrops: { itemId: string; chance: number; maxQuantity: number }[];
  rareDrops: { itemId: string; chance: number }[];
  goldRange?: { min: number; max: number };
}
