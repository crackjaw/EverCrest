import { describe, expect, it, beforeEach } from 'vitest';
import { SaveLoader } from '@/systems/persistence/SaveLoader';
import { SaveBuilder } from '@/systems/persistence/SaveBuilder';
import { primaryKey, backupKey } from '@/data/constants/SaveConstants';
import { CURRENT_SAVE_VERSION, emptyPrestigeState } from '@/data/types';
import type { SaveData } from '@/data/types';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';

async function buildValidSave(): Promise<SaveData> {
  const save: SaveData = {
    saveVersion: CURRENT_SAVE_VERSION,
    createdAt: '2026-05-24T00:00:00Z',
    updatedAt: '2026-05-24T00:00:00Z',
    characterName: 'Aenor',
    characterClass: 'warrior',
    characterLevel: 5,
    checksum: '',
    state: {
      character: {
        name: 'Aenor',
        classId: 'warrior',
        level: 5,
        experience: 0,
        experienceDebt: 0,
        baseStats: { str: 10, sta: 10, int: 10, wis: 10, agi: 10, dex: 10, cha: 10 },
        unallocatedStatPoints: 0,
        currentHP: 100,
        currentMP: 50,
        knownSpells: [],
        memorizedSpells: [null, null, null, null, null, null, null, null, null],
        memorizedCooldowns: [0, 0, 0, 0, 0, 0, 0, 0, 0],
        skills: {},
        isDead: false,
      } as never,
      inventory: {
        equipment: {},
        containers: [null, null, null, null, null, null, null, null],
        bagContents: [[], [], [], [], [], [], [], []],
        copper: 0,
      } as never,
      world: { activeZoneId: null, lastEnteredAt: '' } as never,
      combat: {} as never,
      automation: {
        apBalance: 0,
        unlockedAbilities: [],
        campScriptActive: false,
        totalKills: 0,
      } as never,
      prestige: emptyPrestigeState(),
      uiLayout: {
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
      } as never,
    },
  };
  save.checksum = await SaveCryptoUtil.sha256Hex(SaveBuilder.canonicalize(save));
  return save;
}

beforeEach(() => {
  localStorage.clear();
});

describe('SaveLoader.load', () => {
  it('loads from primary when valid', async () => {
    const save = await buildValidSave();
    localStorage.setItem(primaryKey(0), JSON.stringify(save));
    const result = await SaveLoader.load(0);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.usedBackup).toBe(false);
      expect(result.value.saveData.characterName).toBe('Aenor');
    }
  });

  it('falls back to backup when primary is corrupted', async () => {
    const save = await buildValidSave();
    localStorage.setItem(primaryKey(0), '{not valid json');
    localStorage.setItem(backupKey(0), JSON.stringify(save));
    const result = await SaveLoader.load(0);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.usedBackup).toBe(true);
  });

  it('fails when both keys are corrupted', async () => {
    localStorage.setItem(primaryKey(0), '{bad json');
    localStorage.setItem(backupKey(0), '{also bad');
    const result = await SaveLoader.load(0);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('load_both_keys_failed');
  });

  it('fails when checksum does not match', async () => {
    const save = await buildValidSave();
    save.checksum = '0'.repeat(64);
    localStorage.setItem(primaryKey(0), JSON.stringify(save));
    localStorage.setItem(backupKey(0), JSON.stringify(save));
    const result = await SaveLoader.load(0);
    expect(result.ok).toBe(false);
  });
});
