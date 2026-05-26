export interface ActiveCast {
  spellId: string;
  slotIndex: number;
  startedAt: number;
  completesAt: number;
}

export interface CombatState {
  inCombat: boolean;
  targetMobInstanceId: string | null;
  nextSwingAt: number;
  activeCast: ActiveCast | null;
  combatStartedAt: number | null;
}

export function emptyCombatState(): CombatState {
  return {
    inCombat: false,
    targetMobInstanceId: null,
    nextSwingAt: 0,
    activeCast: null,
    combatStartedAt: null,
  };
}

export interface SerializedCombatState {
  // intentionally empty — combat doesn't persist across sessions
}
