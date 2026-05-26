import { describe, expect, it } from 'vitest';
import { ExportHandler } from '@/systems/persistence/ExportHandler';
import type { SaveData } from '@/data/types';

const sample: SaveData = {
  saveVersion: 1,
  createdAt: '2026-05-24T00:00:00Z',
  updatedAt: '2026-05-24T14:23:01.123Z',
  characterName: 'Aenor!',
  characterClass: 'warrior',
  characterLevel: 12,
  checksum: 'a'.repeat(64),
  state: {} as never,
};

describe('ExportHandler', () => {
  it('builds slugified filename with sanitized timestamp', () => {
    const filename = ExportHandler.buildFilename(sample.characterName, sample.updatedAt);
    expect(filename).toBe('evercrest_save_aenor__2026-05-24T14-23-01-123Z.json');
  });

  it('builds pretty-printed JSON', () => {
    const json = ExportHandler.buildPrettyJson(sample);
    expect(json).toContain('\n');
    expect(json).toContain('  "characterName"');
  });
});
