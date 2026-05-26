import { describe, expect, it } from 'vitest';
import { BuffStore } from '@/systems/character/BuffStore';
import type { BuffInstance } from '@/data/types';

function buff(id: string, expiresAt: number): BuffInstance {
  return {
    instanceId: id,
    spellId: 'dummy_spell',
    appliedAt: 0,
    expiresAt,
    effects: [],
  };
}

describe('BuffStore', () => {
  it('add then get returns the buff', () => {
    const store = new BuffStore();
    store.addBuff(buff('a', 1000));
    expect(store.getActiveBuffs()).toHaveLength(1);
    expect(store.getActiveBuffs()[0].instanceId).toBe('a');
  });

  it('removeBuff returns true when present, false otherwise', () => {
    const store = new BuffStore();
    store.addBuff(buff('a', 1000));
    expect(store.removeBuff('a')).toBe(true);
    expect(store.removeBuff('missing')).toBe(false);
    expect(store.size).toBe(0);
  });

  it('expireDueBuffs removes and returns expired buffs at the given time', () => {
    const store = new BuffStore();
    store.addBuff(buff('a', 100));
    store.addBuff(buff('b', 500));
    store.addBuff(buff('c', 1000));
    const expired = store.expireDueBuffs(500);
    expect(expired.map((b) => b.instanceId).sort()).toEqual(['a', 'b']);
    expect(store.getActiveBuffs().map((b) => b.instanceId)).toEqual(['c']);
  });

  it('clear empties the store', () => {
    const store = new BuffStore();
    store.addBuff(buff('a', 1000));
    store.clear();
    expect(store.size).toBe(0);
  });
});
