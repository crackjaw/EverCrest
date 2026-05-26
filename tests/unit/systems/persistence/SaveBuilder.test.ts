import { describe, expect, it } from 'vitest';
import { SaveBuilder } from '@/systems/persistence/SaveBuilder';
import { GameState } from '@/core/GameState';
import { CURRENT_SAVE_VERSION, emptyPrestigeState, type CharacterState, type InventoryState, type UILayoutState } from '@/data/types';

function makeInitialisedGameState(overrides: Partial<CharacterState> = {}): GameState {
  const gs = new GameState();
  const character: CharacterState = {
    name: 'Aenor',
    classId: 'warrior',
    level: 5,
    experience: 100,
    experienceDebt: 0,
    baseStats: { str: 12, sta: 10, int: 8, wis: 8, agi: 10, dex: 10, cha: 8 },
    unallocatedStatPoints: 0,
    currentHP: 80,
    currentMP: 0,
    knownSpells: [],
    memorizedSpells: [null, null, null, null, null, null, null, null, null],
    memorizedCooldowns: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    skills: {},
    isDead: false,
    ...overrides,
  };
  gs.character = character as unknown as Record<string, unknown>;
  const inventory: InventoryState = {
    equipment: {},
    containers: [null, null, null, null, null, null, null, null],
    bagContents: [[], [], [], [], [], [], [], []],
    copper: 0,
  };
  gs.inventory = inventory as unknown as Record<string, unknown>;
  gs.world = { activeZoneId: 'surefall_glade', lastEnteredAt: '2026-05-25T00:00:00.000Z' } as unknown as Record<string, unknown>;
  gs.combat = {} as unknown as Record<string, unknown>;
  gs.automation = {
    apBalance: 0,
    unlockedAbilities: [],
    campScriptActive: false,
    totalKills: 0,
  } as unknown as Record<string, unknown>;
  gs.prestige = emptyPrestigeState();
  const uiLayout: UILayoutState = {
    panels: {},
    combatLogFilters: {
      hitsToMob: true,
      hitsFromMob: true,
      missByYou: true,
      missByMob: true,
      spellCast: true,
      spellHit: true,
      loot: true,
      xp: true,
      system: true,
    },
    selectedInventoryContainerIndex: null,
  };
  gs.uiLayout = uiLayout as unknown as Record<string, unknown>;
  return gs;
}

describe('SaveBuilder.build', () => {
  it('produces a SaveData with the current save version and a non-empty checksum', async () => {
    const gs = makeInitialisedGameState();
    const built = await SaveBuilder.build(gs);
    expect(built.saveData.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(built.saveData.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(built.bytes).toBe(built.json.length);
  });

  it('canonicalize excludes the checksum field', async () => {
    const gs = makeInitialisedGameState();
    const built = await SaveBuilder.build(gs);
    const canonical = SaveBuilder.canonicalize(built.saveData);
    expect(canonical).not.toContain(built.saveData.checksum);
  });

  it('reflects character fields in the save metadata', async () => {
    const gs = makeInitialisedGameState({ name: 'Bromir', classId: 'druid', level: 12 });
    const built = await SaveBuilder.build(gs);
    expect(built.saveData.characterName).toBe('Bromir');
    expect(built.saveData.characterClass).toBe('druid');
    expect(built.saveData.characterLevel).toBe(12);
  });

  it('throws if the state fails schema validation (empty GameState)', async () => {
    const gs = new GameState();
    await expect(SaveBuilder.build(gs)).rejects.toThrow(/schema validation/);
  });
});
