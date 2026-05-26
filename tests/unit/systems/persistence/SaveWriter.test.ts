import { describe, expect, it, beforeEach } from 'vitest';
import { SaveWriter } from '@/systems/persistence/SaveWriter';
import { primaryKey, backupKey } from '@/data/constants/SaveConstants';
import { emptyPrestigeState } from '@/data/types';
import type { SaveData } from '@/data/types';

const sample: SaveData = {
  saveVersion: 1,
  createdAt: '2026-05-24T00:00:00Z',
  updatedAt: '2026-05-24T00:00:00Z',
  characterName: 'Aenor',
  characterClass: 'warrior',
  characterLevel: 1,
  checksum: 'a'.repeat(64),
  state: {
    character: {} as never,
    inventory: {} as never,
    world: { activeZoneId: null, lastEnteredAt: '' } as never,
    combat: {},
    automation: {} as never,
    prestige: emptyPrestigeState(),
    uiLayout: { panels: {}, combatLogFilters: {} as never, selectedInventoryContainerIndex: null } as never,
  },
};

beforeEach(() => {
  localStorage.clear();
});

describe('SaveWriter.write', () => {
  it('writes both primary and backup keys', () => {
    const json = JSON.stringify(sample);
    const result = SaveWriter.write(0, json, sample);
    expect(result.ok).toBe(true);
    expect(localStorage.getItem(primaryKey(0))).toBe(json);
    expect(localStorage.getItem(backupKey(0))).toBe(json);
  });
});

describe('SaveWriter.writeSync', () => {
  it('writes primary and backup synchronously', () => {
    const json = JSON.stringify(sample);
    const result = SaveWriter.writeSync(2, json);
    expect(result.ok).toBe(true);
    expect(localStorage.getItem(primaryKey(2))).toBe(json);
    expect(localStorage.getItem(backupKey(2))).toBe(json);
  });
});
