import { describe, it } from 'vitest';
import fc from 'fast-check';
import { SaveMigrator } from '@/utils/SaveMigrator';
import { CURRENT_SAVE_VERSION } from '@/data/types';

describe('SaveMigrator idempotence PBT', () => {
  it('migrate is a no-op when input is already at CURRENT_SAVE_VERSION', () => {
    fc.assert(
      fc.property(
        fc.record({
          characterName: fc.string({ minLength: 1, maxLength: 20 }),
          characterLevel: fc.integer({ min: 1, max: 50 }),
        }),
        (extra) => {
          const input = { ...extra, saveVersion: CURRENT_SAVE_VERSION };
          const { result, skipped } = SaveMigrator.migrate(input);
          const r = result as Record<string, unknown>;
          return (
            r.saveVersion === CURRENT_SAVE_VERSION &&
            r.characterName === extra.characterName &&
            r.characterLevel === extra.characterLevel &&
            skipped.length === 0
          );
        },
      ),
    );
  });

  it('migrate(migrate(x)) === migrate(x) for current-version inputs', () => {
    fc.assert(
      fc.property(
        fc.record({
          characterName: fc.string({ minLength: 1 }),
          characterLevel: fc.integer({ min: 1, max: 50 }),
        }),
        (extra) => {
          const input = { ...extra, saveVersion: CURRENT_SAVE_VERSION };
          const once = SaveMigrator.migrate(input).result;
          const twice = SaveMigrator.migrate(once as { saveVersion: number }).result;
          return JSON.stringify(once) === JSON.stringify(twice);
        },
      ),
    );
  });
});
