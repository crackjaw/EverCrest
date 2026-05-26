export type CharacterClassId = 'warrior' | 'magician' | 'druid';

export enum CharacterStat {
  STR = 'str',
  STA = 'sta',
  INT = 'int',
  WIS = 'wis',
  AGI = 'agi',
  DEX = 'dex',
  CHA = 'cha',
}

export enum EquipmentSlot {
  PRIMARY = 'primary',
  SECONDARY = 'secondary',
  RANGE = 'range',
  HEAD = 'head',
  FACE = 'face',
  NECK = 'neck',
  SHOULDERS = 'shoulders',
  ARMS = 'arms',
  BACK = 'back',
  WRIST_L = 'wrist_l',
  WRIST_R = 'wrist_r',
  HANDS = 'hands',
  CHEST = 'chest',
  WAIST = 'waist',
  LEGS = 'legs',
  FEET = 'feet',
  EAR_L = 'ear_l',
  EAR_R = 'ear_r',
  RING_L = 'ring_l',
  RING_R = 'ring_r',
  CHARM = 'charm',
}

export const ALL_EQUIPMENT_SLOTS: readonly EquipmentSlot[] = Object.values(EquipmentSlot);

export type ArmorType = 'cloth' | 'leather' | 'chain' | 'plate';
export type WeaponType =
  | '1h_blunt'
  | '1h_slashing'
  | '1h_piercing'
  | '2h_blunt'
  | '2h_slashing'
  | 'bow'
  | 'thrown'
  | 'shield';
export type DamageType = 'physical' | 'fire' | 'cold' | 'magic' | 'poison' | 'disease';
export type ItemType = 'weapon' | 'armor' | 'accessory' | 'consumable' | 'quest';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type FactionId = string;

export enum SpellEffectType {
  DAMAGE = 'damage',
  HEAL = 'heal',
  BUFF = 'buff',
  DEBUFF = 'debuff',
  SUMMON = 'summon',
}

export enum SpellTargetType {
  SELF = 'self',
  ENEMY = 'enemy',
  ALLY = 'ally',
  AREA = 'area',
}

export type ConColor = 'green' | 'light_blue' | 'blue' | 'white' | 'yellow' | 'red';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
