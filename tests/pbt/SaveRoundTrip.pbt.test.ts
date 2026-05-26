import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';
import { SaveBuilder } from '@/systems/persistence/SaveBuilder';
import type { SaveData } from '@/data/types';

const characterClass = fc.constantFrom('warrior', 'magician', 'druid' as const);

const saveDataArb = fc.record({
  characterName: fc.string({ minLength: 1, maxLength: 20 }),
  characterClass,
  characterLevel: fc.integer({ min: 1, max: 50 }),
  copper: fc.integer({ min: 0, max: 1_000_000 }),
});

describe('Save round-trip PBT', () => {
  it('checksum is deterministic for the same canonical content', async () => {
    await fc.assert(
      fc.asyncProperty(saveDataArb, async (input) => {
        const save: SaveData = {
          saveVersion: 1,
          createdAt: '2026-05-24T00:00:00Z',
          updatedAt: '2026-05-24T00:00:00Z',
          characterName: input.characterName,
          characterClass: input.characterClass as SaveData['characterClass'],
          characterLevel: input.characterLevel,
          checksum: '',
          state: {} as never,
        };
        const c1 = await SaveCryptoUtil.sha256Hex(SaveBuilder.canonicalize(save));
        const c2 = await SaveCryptoUtil.sha256Hex(SaveBuilder.canonicalize(save));
        return c1 === c2;
      }),
      { numRuns: 50 },
    );
  });

  it('checksum changes when characterLevel changes', async () => {
    await fc.assert(
      fc.asyncProperty(
        saveDataArb,
        fc.integer({ min: 1, max: 50 }),
        async (input, otherLevel) => {
          if (otherLevel === input.characterLevel) return true;
          const a: SaveData = {
            saveVersion: 1,
            createdAt: '2026-05-24T00:00:00Z',
            updatedAt: '2026-05-24T00:00:00Z',
            characterName: input.characterName,
            characterClass: input.characterClass as SaveData['characterClass'],
            characterLevel: input.characterLevel,
            checksum: '',
            state: {} as never,
          };
          const b: SaveData = { ...a, characterLevel: otherLevel };
          const ca = await SaveCryptoUtil.sha256Hex(SaveBuilder.canonicalize(a));
          const cb = await SaveCryptoUtil.sha256Hex(SaveBuilder.canonicalize(b));
          return ca !== cb;
        },
      ),
      { numRuns: 50 },
    );
  });
});
