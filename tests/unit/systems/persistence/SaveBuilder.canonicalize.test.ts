import { describe, expect, it } from 'vitest';
import { SaveBuilder } from '@/systems/persistence/SaveBuilder';
import { emptyPrestigeState, type SaveData } from '@/data/types';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';

function base(state: Record<string, unknown>): SaveData {
  return {
    saveVersion: 2,
    createdAt: '2026-05-24T00:00:00Z',
    updatedAt: '2026-05-24T00:00:00Z',
    characterName: 'Aenor',
    characterClass: 'warrior',
    characterLevel: 1,
    checksum: '',
    state: state as unknown as SaveData['state'],
  };
}

describe('SaveBuilder.canonicalize stability', () => {
  it('produces identical output regardless of key insertion order', () => {
    const a = base({
      character: { name: 'A', level: 5, hp: 50 } as never,
      inventory: {} as never,
      world: { activeZoneId: 'z' } as never,
      combat: {} as never,
      automation: {} as never,
      prestige: emptyPrestigeState(),
      uiLayout: { panels: {} } as never,
    });
    const b = base({
      world: { activeZoneId: 'z' } as never,
      automation: {} as never,
      uiLayout: { panels: {} } as never,
      character: { hp: 50, level: 5, name: 'A' } as never,
      prestige: emptyPrestigeState(),
      combat: {} as never,
      inventory: {} as never,
    });
    expect(SaveBuilder.canonicalize(a)).toBe(SaveBuilder.canonicalize(b));
  });

  it('treats absent vs explicitly-undefined optional fields as equivalent', () => {
    const without = base({
      character: { name: 'A', level: 1 } as never,
      inventory: {} as never,
      world: {} as never,
      combat: {} as never,
      automation: {} as never,
      prestige: emptyPrestigeState(),
      uiLayout: {} as never,
    });
    const withUndef = base({
      character: { name: 'A', level: 1, lastDeath: undefined } as never,
      inventory: {} as never,
      world: {} as never,
      combat: {} as never,
      automation: {} as never,
      prestige: emptyPrestigeState(),
      uiLayout: {} as never,
    });
    expect(SaveBuilder.canonicalize(without)).toBe(SaveBuilder.canonicalize(_withUndef(withUndef)));
  });

  it('checksum recomputed over the parsed-back JSON matches the original', async () => {
    const original = base({
      character: { name: 'A', level: 5 } as never,
      inventory: {} as never,
      world: {} as never,
      combat: {} as never,
      automation: {} as never,
      prestige: emptyPrestigeState(),
      uiLayout: {} as never,
    });
    const canonicalBefore = SaveBuilder.canonicalize(original);
    const checksum = await SaveCryptoUtil.sha256Hex(canonicalBefore);
    original.checksum = checksum;
    // Round-trip through JSON.stringify + parse (as if writing/reading from disk)
    const reread = JSON.parse(JSON.stringify(original)) as SaveData;
    const canonicalAfter = SaveBuilder.canonicalize(reread);
    expect(await SaveCryptoUtil.sha256Hex(canonicalAfter)).toBe(checksum);
  });

  it('omits undefined array elements consistently as null (matches JSON.stringify)', () => {
    const a = base({
      character: { memorizedSpells: ['fire_bolt', undefined, 'heal'] } as never,
      inventory: {} as never,
      world: {} as never,
      combat: {} as never,
      automation: {} as never,
      prestige: emptyPrestigeState(),
      uiLayout: {} as never,
    });
    const canonical = SaveBuilder.canonicalize(a);
    expect(canonical).toContain('"fire_bolt"');
    expect(canonical).toContain('"heal"');
    expect(canonical).not.toContain('undefined');
  });
});

function _withUndef<T>(v: T): T {
  return v;
}
