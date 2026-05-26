import type { CharacterClassId, CharacterStat } from './Enums';

export interface DeathSnapshot {
  diedAt: string;
  zoneId: string;
  killedByMobId?: string;
  debtAdded: number;
}

export interface CharacterState {
  name: string;
  classId: CharacterClassId;
  level: number;
  experience: number;
  experienceDebt: number;
  baseStats: Record<CharacterStat, number>;
  unallocatedStatPoints: number;
  currentHP: number;
  currentMP: number;
  knownSpells: string[];
  memorizedSpells: (string | null)[];   // length 9
  memorizedCooldowns: number[];         // length 9; epoch ms when ready
  skills: Record<string, number>;
  isDead: boolean;
  lastDeath?: DeathSnapshot;
}
