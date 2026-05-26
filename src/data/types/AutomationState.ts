export const enum AutomationAbilityId {
  AUTO_ATTACK = 'auto_attack',
  AUTO_PULL = 'auto_pull',
  AUTO_REST = 'auto_rest',
  AUTO_LOOT = 'auto_loot',
  AUTO_SELL = 'auto_sell',
  CAMP_SCRIPT = 'camp_script',
}

// Runtime alias for use in non-const-enum contexts (Zod, JSON)
export const AutomationAbilityIds = {
  AUTO_ATTACK: 'auto_attack',
  AUTO_PULL: 'auto_pull',
  AUTO_REST: 'auto_rest',
  AUTO_LOOT: 'auto_loot',
  AUTO_SELL: 'auto_sell',
  CAMP_SCRIPT: 'camp_script',
} as const;

export type AutomationAbilityIdValue = (typeof AutomationAbilityIds)[keyof typeof AutomationAbilityIds];

export interface AutomationAbilityDefinition {
  id: AutomationAbilityIdValue;
  name: string;
  description: string;
  apCost: number;
  levelRequirement: number;
  prerequisites: AutomationAbilityIdValue[];
}

export interface AutomationState {
  apBalance: number;
  unlockedAbilities: AutomationAbilityIdValue[];
  campScriptActive: boolean;
  totalKills: number;
}

export interface SerializedAutomationState {
  apBalance: number;
  unlockedAbilities: AutomationAbilityIdValue[];
  campScriptActive: boolean;
  totalKills: number;
}

export function emptyAutomationState(): AutomationState {
  return {
    apBalance: 0,
    unlockedAbilities: [],
    campScriptActive: false,
    totalKills: 0,
  };
}
