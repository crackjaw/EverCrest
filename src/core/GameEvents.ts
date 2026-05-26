export enum GameEvent {
  COMBAT_HIT = 'combat:hit',
  COMBAT_MISS = 'combat:miss',
  COMBAT_SPELL = 'combat:spell',
  COMBAT_MOB_DIED = 'combat:mobDied',
  COMBAT_PLAYER_DIED = 'combat:playerDied',
  XP_GAINED = 'character:xpGained',
  LEVEL_UP = 'character:levelUp',
  STAT_CHANGED = 'character:statChanged',
  ITEM_LOOTED = 'world:itemLooted',
  ZONE_CHANGED = 'world:zoneChanged',
  MOB_SPAWNED = 'world:mobSpawned',
  MOB_DESPAWNED = 'world:mobDespawned',
  BUFF_APPLIED = 'combat:buffApplied',
  BUFF_EXPIRED = 'combat:buffExpired',
  SAVE_COMPLETED = 'persistence:saveCompleted',
  PRESTIGE_ASCENDED = 'prestige:ascended',
  AUTOMATION_TICK = 'automation:tick',
  AP_GAINED = 'automation:apGained',
  PANEL_MOVED = 'ui:panelMoved',
  PANEL_RESIZED = 'ui:panelResized',
  SETTINGS_CHANGED = 'settings:changed',
  SKILL_UPS = 'character:skillUps',
  SAVE_REQUESTED = 'persistence:saveRequested',
  MOB_ENGAGED_PLAYER = 'world:mobEngagedPlayer',
  CORPSE_CREATED = 'world:corpseCreated',
  CORPSE_EXPIRED = 'world:corpseExpired',
  TRAVEL_BLOCKED = 'world:travelBlocked',
  SPELL_CAST_STARTED = 'combat:spellCastStarted',
  SPELL_CAST_COMPLETED = 'combat:spellCastCompleted',
  COMBAT_STARTED = 'combat:started',
  COMBAT_ENDED = 'combat:ended',
  DAMAGE_DEALT = 'combat:damageDealt',
  AUTOMATION_ABILITY_PURCHASED = 'automation:abilityPurchased',
  CAMP_SCRIPT_TOGGLED = 'automation:campScriptToggled',
  SHOW_DEATH_MODAL = 'ui:showDeathModal',
  SAVE_FAILED = 'persistence:saveFailed',
  LOAD_FAILED = 'persistence:loadFailed',
  SAVE_DELETED = 'persistence:saveDeleted',
  PRESTIGE_THRESHOLD_REACHED = 'prestige:thresholdReached',
  PRESTIGE_BONUS_PURCHASED = 'prestige:bonusPurchased',
  PRESTIGE_POP_ENTERED = 'prestige:popEntered',
  PRESTIGE_POP_EXITED = 'prestige:popExited',
  TARGET_CHANGED = 'combat:targetChanged',
}

export interface GameEventMap {
  [GameEvent.COMBAT_HIT]: { attackerId: string; targetId: string; damage: number };
  [GameEvent.COMBAT_MISS]: { attackerId: string; targetId: string };
  [GameEvent.COMBAT_SPELL]: { casterId: string; spellId: string; targetId?: string };
  [GameEvent.COMBAT_MOB_DIED]: { mobInstanceId: string; mobId: string; xpAwarded: number };
  [GameEvent.COMBAT_PLAYER_DIED]: { killedByMobId?: string };
  [GameEvent.XP_GAINED]: { amount: number; source: string };
  [GameEvent.LEVEL_UP]: { oldLevel: number; newLevel: number };
  [GameEvent.STAT_CHANGED]: { stat: string };
  [GameEvent.ITEM_LOOTED]: { itemId: string; rarity: string };
  [GameEvent.ZONE_CHANGED]: { fromZoneId: string | null; toZoneId: string };
  [GameEvent.MOB_SPAWNED]: { mobInstanceId: string; mobId: string };
  [GameEvent.MOB_DESPAWNED]: { mobInstanceId: string };
  [GameEvent.BUFF_APPLIED]: { buffId: string; targetId: string; durationMs: number };
  [GameEvent.BUFF_EXPIRED]: { buffId: string; targetId: string };
  [GameEvent.SAVE_COMPLETED]: { timestamp: string };
  [GameEvent.PRESTIGE_ASCENDED]: { ascensionCount: number; shardsAwarded: number; title: string };
  [GameEvent.AUTOMATION_TICK]: { actionsTaken: number };
  [GameEvent.AP_GAINED]: { amount: number };
  [GameEvent.PANEL_MOVED]: { panelId: string; x: number; y: number };
  [GameEvent.PANEL_RESIZED]: { panelId: string; width: number; height: number };
  [GameEvent.SETTINGS_CHANGED]: Record<string, never>;
  [GameEvent.SKILL_UPS]: {
    upgrades: { skillId: string; oldValue: number; newValue: number }[];
  };
  [GameEvent.SAVE_REQUESTED]: Record<string, never>;
  [GameEvent.MOB_ENGAGED_PLAYER]: {
    mobInstanceId: string;
    reason: 'aggro' | 'assist' | 'pull';
  };
  [GameEvent.CORPSE_CREATED]: { corpseId: string; mobDefId: string };
  [GameEvent.CORPSE_EXPIRED]: { corpseId: string };
  [GameEvent.TRAVEL_BLOCKED]: { toZoneId: string; reason: string };
  [GameEvent.SPELL_CAST_STARTED]: { spellId: string; slotIndex: number; castTimeMs: number };
  [GameEvent.SPELL_CAST_COMPLETED]: { spellId: string; slotIndex: number };
  [GameEvent.COMBAT_STARTED]: { mobInstanceId: string };
  [GameEvent.COMBAT_ENDED]: { reason: 'killed' | 'fled' | 'player_died' };
  [GameEvent.DAMAGE_DEALT]: {
    attackerId: string;
    targetId: string;
    damage: number;
    damageType: 'physical' | 'fire' | 'cold' | 'magic' | 'poison' | 'disease';
    source: 'melee' | 'spell' | 'proc' | 'recurring';
    isCrit?: boolean;
  };
  [GameEvent.AUTOMATION_ABILITY_PURCHASED]: { abilityId: string };
  [GameEvent.CAMP_SCRIPT_TOGGLED]: { active: boolean };
  [GameEvent.SHOW_DEATH_MODAL]: { killedByMobId?: string; debtAdded: number };
  [GameEvent.SAVE_FAILED]: { slot: number; reason: string };
  [GameEvent.LOAD_FAILED]: { slot: number; reason: string };
  [GameEvent.SAVE_DELETED]: { slot: number };
  [GameEvent.PRESTIGE_THRESHOLD_REACHED]: { level: number };
  [GameEvent.PRESTIGE_BONUS_PURCHASED]: { nodeId: string; category: string; tier: number };
  [GameEvent.PRESTIGE_POP_ENTERED]: Record<string, never>;
  [GameEvent.PRESTIGE_POP_EXITED]: Record<string, never>;
  [GameEvent.TARGET_CHANGED]: { mobInstanceId: string | null };
}
