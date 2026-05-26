import type { CorpseInstance } from './CorpseInstance';
import type { MobInstance } from './MobInstance';

export interface RespawnTimer {
  id: string;
  mobDefId: string;
  spawnAt: number;
}

export interface WorldState {
  activeZoneId: string | null;
  mobInstances: MobInstance[];
  corpses: CorpseInstance[];
  respawnTimers: RespawnTimer[];
  aggroTimer: { lastTickAt: number };
  lastEnteredAt: string;
}

export interface SerializedWorldState {
  activeZoneId: string | null;
  lastEnteredAt: string;
}

export const CORPSE_DESPAWN_MS = 300_000;
export const AGGRO_TICK_INTERVAL_MS = 2_000;
export const AGGRO_CHANCE_PER_TICK = 0.15;
export const WORLD_TICK_INTERVAL_MS = 1_000;

export function emptyWorldState(): WorldState {
  return {
    activeZoneId: null,
    mobInstances: [],
    corpses: [],
    respawnTimers: [],
    aggroTimer: { lastTickAt: 0 },
    lastEnteredAt: '',
  };
}
