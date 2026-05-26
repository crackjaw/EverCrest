import type {
  CharacterClassId,
  CharacterStat,
  DamageType,
  SpellEffectType,
  SpellTargetType,
} from './Enums';

export interface BuffEffect {
  stat?: CharacterStat;
  value: number;
  hpBonus?: number;
  manaBonus?: number;
  acBonus?: number;
  hasteFactor?: number;
}

export interface SpellDefinition {
  id: string;
  name: string;
  description: string;
  levelRequired: number;
  classRestrictions: CharacterClassId[];
  manaCost: number;
  castTimeMs: number;
  cooldownMs: number;
  effectType: SpellEffectType;
  targetType: SpellTargetType;
  damageRange?: { min: number; max: number };
  damageType?: DamageType;
  healRange?: { min: number; max: number };
  buffDuration?: number;
  buffEffects?: BuffEffect[];
  recurringTick?: { intervalMs: number; ticks: number };
  petType?: string;
  spriteKey: string;
}
