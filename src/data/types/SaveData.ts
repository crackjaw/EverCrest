import type { CharacterClassId } from './Enums';
import type { CharacterState } from './CharacterState';
import type { InventoryState } from './InventoryState';
import type { SerializedWorldState } from './WorldState';
import type { SerializedCombatState } from './CombatState';
import type { SerializedAutomationState } from './AutomationState';
import type { SerializedUILayoutState } from './UILayoutState';
import type { PrestigeState } from './PrestigeState';

export const CURRENT_SAVE_VERSION = 2;

/**
 * JSON-safe snapshot of the entire mutable game state.
 * Domain slices populated as later units land:
 *   - character + inventory (Unit 2 — concrete)
 *   - world (Unit 3 — concrete)
 *   - combat + automation (Unit 4 — concrete)
 *   - uiLayout (Unit 5 — concrete)
 *   - prestige (Unit 7 — placeholder)
 */
export interface SerializedGameState {
  character: CharacterState;
  inventory: InventoryState;
  world: SerializedWorldState;
  combat: SerializedCombatState;
  automation: SerializedAutomationState;
  prestige: PrestigeState;
  uiLayout: SerializedUILayoutState;
}

export interface SaveData {
  saveVersion: number;
  createdAt: string;
  updatedAt: string;
  characterName: string;
  characterClass: CharacterClassId;
  characterLevel: number;
  checksum: string;
  state: SerializedGameState;
}
