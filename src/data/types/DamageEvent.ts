import type { DamageType } from './Enums';

export type DamageSource = 'melee' | 'spell' | 'proc' | 'recurring';

export interface DamageEvent {
  attackerId: string;
  targetId: string;
  damage: number;
  damageType: DamageType;
  source: DamageSource;
  isCrit?: boolean;
}
