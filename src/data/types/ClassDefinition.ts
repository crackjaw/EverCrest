import type { ArmorType, CharacterClassId, CharacterStat, WeaponType } from './Enums';

export interface ClassDefinition {
  id: CharacterClassId;
  name: string;
  description: string;
  baseStats: Record<CharacterStat, number>;
  hitPointsPerLevel: number;
  manaPerLevel: number;
  primaryStat: CharacterStat;
  manaUser: boolean;
  pureCaster: boolean;
  meleeCapable: boolean;
  armorRestrictions: ArmorType[];
  weaponRestrictions: WeaponType[];
  meditation: boolean;
  startingSpells: string[];
  startingSkills: string[];
}
