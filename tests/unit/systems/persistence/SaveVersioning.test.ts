import { describe, expect, it } from 'vitest';
import { SaveDataSchema, SerializedGameStateSchema } from '@/data/schemas/SaveData.schema';
import { CURRENT_SAVE_VERSION } from '@/data/types';
import snapshot from '../../../snapshots/SaveDataSchema.snapshot.json';

describe('Save Versioning Snapshot', () => {
  it('top-level schema keys match snapshot (or version is bumped)', () => {
    const currentKeys = Object.keys(SaveDataSchema.shape).sort();
    const snapshotKeys = [...snapshot.topLevelKeys].sort();
    if (JSON.stringify(currentKeys) !== JSON.stringify(snapshotKeys)) {
      expect(CURRENT_SAVE_VERSION).toBeGreaterThan(snapshot.version);
    } else {
      expect(currentKeys).toEqual(snapshotKeys);
    }
  });

  it('state-level schema keys match snapshot (or version is bumped)', () => {
    const stateKeys = Object.keys(SerializedGameStateSchema.shape).sort();
    const snapshotStateKeys = [...snapshot.stateKeys].sort();
    if (JSON.stringify(stateKeys) !== JSON.stringify(snapshotStateKeys)) {
      expect(CURRENT_SAVE_VERSION).toBeGreaterThan(snapshot.version);
    } else {
      expect(stateKeys).toEqual(snapshotStateKeys);
    }
  });
});
