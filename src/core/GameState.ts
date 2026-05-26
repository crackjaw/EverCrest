import {
  DEFAULT_SETTINGS,
  emptyPrestigeState,
  emptyWorldState,
  type PrestigeState,
  type SerializedGameState,
  type SettingsState,
} from '@/data/types';

export class GameState {
  // Domain slices are filled in by their owning units (2 through 7).
  // For Unit 1, all slices begin as empty objects to keep the skeleton valid.
  character: Record<string, unknown> = {};
  inventory: Record<string, unknown> = {};
  world: Record<string, unknown> = {};
  combat: Record<string, unknown> = {};
  automation: Record<string, unknown> = {};
  prestige: PrestigeState = emptyPrestigeState();
  uiLayout: Record<string, unknown> = {};

  // Settings live here for in-memory reads but are persisted via SettingsManager
  // to a separate localStorage key (per NFR Design Pattern S-03).
  settings: SettingsState = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as SettingsState;

  // Set true by PreloadScene if any character save exists in any slot.
  hasSave = false;

  // The slot currently loaded/being saved to. Null at MainMenu before slot is picked.
  // Not serialized into SaveData — slot identity is the storage key, not save content.
  activeSaveSlot: number | null = null;

  toJSON(): SerializedGameState {
    return {
      character: this.character as unknown as SerializedGameState['character'],
      inventory: this.inventory as unknown as SerializedGameState['inventory'],
      world: this.world as unknown as SerializedGameState['world'],
      combat: this.combat as unknown as SerializedGameState['combat'],
      automation: this.automation as unknown as SerializedGameState['automation'],
      prestige: this.prestige,
      uiLayout: this.uiLayout as unknown as SerializedGameState['uiLayout'],
    };
  }

  applySerialized(data: SerializedGameState): void {
    this.character = data.character as unknown as Record<string, unknown>;
    this.inventory = data.inventory as unknown as Record<string, unknown>;
    // World only persists {activeZoneId, lastEnteredAt}. Restore the runtime
    // fields (mobInstances, corpses, respawnTimers, aggroTimer) from defaults so
    // WorldSystem can iterate them safely on the next tick. activeZoneId is
    // kept as null so the caller's post-load re-entry (worldSystem.enterZone)
    // actually runs instead of short-circuiting on the same-zone check.
    const dataWorld = data.world as { activeZoneId?: string | null; lastEnteredAt?: string };
    const fresh = emptyWorldState();
    fresh.lastEnteredAt = dataWorld.lastEnteredAt ?? '';
    this.world = fresh as unknown as Record<string, unknown>;
    this.pendingZoneIdAfterLoad = dataWorld.activeZoneId ?? null;
    this.combat = data.combat as unknown as Record<string, unknown>;
    this.automation = data.automation as unknown as Record<string, unknown>;
    this.prestige = data.prestige;
    this.uiLayout = data.uiLayout as unknown as Record<string, unknown>;
  }

  /**
   * Set by applySerialized so the post-load caller can re-enter the saved zone
   * to repopulate the mob pool. Cleared after the caller consumes it.
   */
  pendingZoneIdAfterLoad: string | null = null;
}
