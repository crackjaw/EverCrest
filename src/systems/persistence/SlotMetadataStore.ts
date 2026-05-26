import { SLOT_METADATA_KEY, SAVE_SLOT_COUNT, isValidSlot } from '@/data/constants/SaveConstants';
import type { SlotMetadata, SlotMetadataIndex } from '@/data/types';
import { Logger } from '@/utils/Logger';

function emptyIndex(): SlotMetadataIndex {
  return { slots: new Array<SlotMetadata | null>(SAVE_SLOT_COUNT).fill(null) };
}

export const SlotMetadataStore = {
  read(): SlotMetadataIndex {
    const raw = localStorage.getItem(SLOT_METADATA_KEY);
    if (!raw) return emptyIndex();
    try {
      const parsed = JSON.parse(raw) as Partial<SlotMetadataIndex>;
      if (!Array.isArray(parsed.slots)) return emptyIndex();
      const slots = new Array<SlotMetadata | null>(SAVE_SLOT_COUNT).fill(null);
      for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
        const entry = parsed.slots[i];
        if (entry && typeof entry === 'object' && typeof (entry as SlotMetadata).characterName === 'string') {
          slots[i] = entry as SlotMetadata;
        }
      }
      return { slots };
    } catch (err) {
      Logger.warn('slot_metadata_parse_failed', { error: String(err) });
      return emptyIndex();
    }
  },

  write(index: SlotMetadataIndex): void {
    try {
      localStorage.setItem(SLOT_METADATA_KEY, JSON.stringify(index));
    } catch (err) {
      Logger.warn('slot_metadata_write_failed', { error: String(err) });
    }
  },

  updateSlot(slot: number, metadata: SlotMetadata | null): SlotMetadataIndex {
    if (!isValidSlot(slot)) return this.read();
    const index = this.read();
    index.slots[slot] = metadata;
    this.write(index);
    return index;
  },

  getSlot(slot: number): SlotMetadata | null {
    if (!isValidSlot(slot)) return null;
    return this.read().slots[slot];
  },

  hasAnySave(): boolean {
    return this.read().slots.some((s) => s !== null);
  },
};
