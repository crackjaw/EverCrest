import { describe, expect, it } from 'vitest';
import { SaveMigrator } from '@/utils/SaveMigrator';
import { CURRENT_SAVE_VERSION } from '@/data/types';

describe('SaveMigrator (Unit 6 refactored single-map registry)', () => {
  it('reports current version status via isAtCurrentVersion', () => {
    expect(SaveMigrator.isAtCurrentVersion(CURRENT_SAVE_VERSION)).toBe(true);
    expect(SaveMigrator.isAtCurrentVersion(CURRENT_SAVE_VERSION - 1)).toBe(false);
  });

  it('returns input unchanged when already at current version', () => {
    const input = { saveVersion: CURRENT_SAVE_VERSION, foo: 'bar' };
    const { result, skipped } = SaveMigrator.migrate(input);
    expect((result as { saveVersion: number }).saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(skipped).toEqual([]);
  });

  it('throws when input is missing saveVersion', () => {
    expect(() => SaveMigrator.migrate({ foo: 'bar' })).toThrow();
  });

  it('migrate produces a {result, skipped} tuple', () => {
    const out = SaveMigrator.migrate({ saveVersion: CURRENT_SAVE_VERSION });
    expect(out).toHaveProperty('result');
    expect(out).toHaveProperty('skipped');
  });
});
