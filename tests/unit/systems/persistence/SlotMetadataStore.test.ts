import { describe, expect, it, beforeEach } from 'vitest';
import { SlotMetadataStore } from '@/systems/persistence/SlotMetadataStore';
import { SAVE_SLOT_COUNT } from '@/data/constants/SaveConstants';
import type { SlotMetadata } from '@/data/types';

beforeEach(() => {
  localStorage.clear();
});

function fakeMetadata(slot: number, name = 'Aenor'): SlotMetadata {
  return {
    slot,
    characterName: name,
    characterClass: 'warrior',
    characterLevel: 10,
    saveVersion: 1,
    updatedAt: '2026-05-24T00:00:00Z',
    bytes: 12345,
  };
}

describe('SlotMetadataStore', () => {
  it('returns empty index when key not set', () => {
    const index = SlotMetadataStore.read();
    expect(index.slots).toHaveLength(SAVE_SLOT_COUNT);
    expect(index.slots.every((s) => s === null)).toBe(true);
  });

  it('updateSlot persists and read returns it', () => {
    const meta = fakeMetadata(1);
    SlotMetadataStore.updateSlot(1, meta);
    const index = SlotMetadataStore.read();
    expect(index.slots[1]).toEqual(meta);
    expect(index.slots[0]).toBeNull();
  });

  it('hasAnySave reflects occupancy', () => {
    expect(SlotMetadataStore.hasAnySave()).toBe(false);
    SlotMetadataStore.updateSlot(0, fakeMetadata(0));
    expect(SlotMetadataStore.hasAnySave()).toBe(true);
    SlotMetadataStore.updateSlot(0, null);
    expect(SlotMetadataStore.hasAnySave()).toBe(false);
  });

  it('getSlot returns null for invalid slots', () => {
    expect(SlotMetadataStore.getSlot(-1)).toBeNull();
    expect(SlotMetadataStore.getSlot(SAVE_SLOT_COUNT)).toBeNull();
  });

  it('returns empty index when stored value is malformed', () => {
    localStorage.setItem('evercrest_slot_metadata', '{not json');
    const index = SlotMetadataStore.read();
    expect(index.slots.every((s) => s === null)).toBe(true);
  });
});
