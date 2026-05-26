export interface CorpseItem {
  instanceId: string;
  definitionId: string;
  quantity: number;
}

export interface CorpseInstance {
  id: string;
  mobDefId: string;
  zoneId: string;
  diedAt: number;
  expiresAt: number;
  remainingLoot: CorpseItem[];
  remainingGold: number;
}
