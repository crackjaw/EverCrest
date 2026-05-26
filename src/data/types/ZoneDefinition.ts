export interface ZoneMobPoolEntry {
  mobId: string;
  weight: number;
  maxConcurrent: number;
}

export type ZoneUnlockCondition =
  | { type: 'level'; requiredLevel: number }
  | { type: 'item'; requiredItemId: string }
  | { type: 'quest'; requiredQuestId: string };

export interface ZoneConnection {
  fromZoneId: string;
  toZoneId: string;
  unlockCondition?: ZoneUnlockCondition;
  description?: string;
}

export interface ZoneDefinition {
  id: string;
  name: string;
  description: string;
  levelRange: { min: number; max: number };
  backgroundAssetKey: string;
  musicAssetKey: string;
  ambientSfxKeys: string[];
  mobPool: ZoneMobPoolEntry[];
  connections: ZoneConnection[];
  isTutorial: boolean;
  /** Optional per-zone override for the aggro tick interval (defaults to AGGRO_TICK_INTERVAL_MS). */
  aggroIntervalMs?: number;
  /** Optional per-zone override for the aggro chance per tick (defaults to AGGRO_CHANCE_PER_TICK). */
  aggroChancePerTick?: number;
  /** True for the Plane of Power cutscene zone (Unit 7). Non-interactive, no combat. */
  isPrestigeZone?: boolean;
}
