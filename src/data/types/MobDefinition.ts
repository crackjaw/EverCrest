import type { ConColor, FactionId } from './Enums';

export interface ProcAbility {
  id: string;
  name: string;
  chance: number;
  spellId?: string;
  damageBonus?: { min: number; max: number };
}

export interface MobDefinition {
  id: string;
  name: string;
  level: number;
  hp: number;
  damageRange: { min: number; max: number };
  armorClass: number;
  xpReward: number;
  lootTableId: string;
  respawnSeconds: number;
  faction: FactionId;
  aggro: boolean;
  runsAtPercent: number;
  assists: string[];
  procAbilities: ProcAbility[];
  con: ConColor | null;
}
