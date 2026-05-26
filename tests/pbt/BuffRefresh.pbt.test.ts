import { describe, it } from 'vitest';
import fc from 'fast-check';
import { BuffStore } from '@/systems/character/BuffStore';
import { IdGenerator } from '@/utils/IdGenerator';
import type { BuffInstance } from '@/data/types';

function makeBuff(spellId: string, expiresAt: number): BuffInstance {
  return {
    instanceId: IdGenerator.newId(),
    spellId,
    appliedAt: 0,
    expiresAt,
    effects: [],
  };
}

function applyWithRefresh(store: BuffStore, buff: BuffInstance): void {
  const existing = store.getActiveBuffs().find((b) => b.spellId === buff.spellId);
  if (existing) store.removeBuff(existing.instanceId);
  store.addBuff(buff);
}

describe('Buff refresh policy — properties', () => {
  it('PBT-02 (COMBAT-07): N applications of same-spellId produce exactly 1 active buff', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 10 }),
        fc.integer({ min: 1, max: 50 }),
        (spellId, n) => {
          const store = new BuffStore();
          for (let i = 0; i < n; i++) {
            applyWithRefresh(store, makeBuff(spellId, 1000));
          }
          return store.getActiveBuffs().filter((b) => b.spellId === spellId).length === 1;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-02: applications of N distinct spellIds produce N active buffs', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1, maxLength: 10 }), { minLength: 1, maxLength: 20 }),
        (spellIds) => {
          const store = new BuffStore();
          for (const id of spellIds) {
            applyWithRefresh(store, makeBuff(id, 1000));
          }
          return store.getActiveBuffs().length === spellIds.length;
        },
      ),
      { numRuns: 100 },
    );
  });
});
