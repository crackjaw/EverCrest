import { describe, expect, it } from 'vitest';
import { QuotaTrimmer, isQuotaError } from '@/utils/QuotaTrimmer';
import { emptyPrestigeState } from '@/data/types';
import type { SaveData } from '@/data/types';

const sampleSave: SaveData = {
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

describe('QuotaTrimmer.trim', () => {
  it('returns a TrimReport with fieldsRemoved array', () => {
    const { trimmed, report } = QuotaTrimmer.trim(sampleSave);
    expect(trimmed).toBeDefined();
    expect(Array.isArray(report.fieldsRemoved)).toBe(true);
  });
});

describe('isQuotaError', () => {
  it('returns true for DOMException with QuotaExceededError name', () => {
    const err = new DOMException('quota', 'QuotaExceededError');
    expect(isQuotaError(err)).toBe(true);
  });

  it('returns false for non-DOMException', () => {
    expect(isQuotaError(new Error('whatever'))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
  });
});
