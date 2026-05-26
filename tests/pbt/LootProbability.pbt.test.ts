import { describe, it, expect } from 'vitest';
import classes from '../../public/data/classes.json' assert { type: 'json' };
import zones from '../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../public/data/mobs.json' assert { type: 'json' };
import items from '../../public/data/items.json' assert { type: 'json' };
import spells from '../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../public/data/skill-tiers.json' assert { type: 'json' };

import { WorldSystem } from '@/systems/world/WorldSystem';
import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { DataManager } from '@/data/DataManager';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { mulberry32 } from '../helpers/rng';

function build(seed: number) {
  const data = new DataManager();
  data.validateAllData({
    json: {
      get: (key) => ({ classes, zones, mobs, items, spells, 'loot-tables': lootTables, 'skill-tiers': skillTiers } as Record<string, unknown>)[key],
    },
  });
  const state = new GameState();
  const bus = new EventBus();
  const character = new CharacterSystem(bus, state, data);
  character.initNewCharacter('warrior', 'Aenor');
  const world = new WorldSystem(bus, state, data, character, mulberry32(seed));
  return { world, data };
}

describe('Loot probability — properties (10k samples)', () => {
  it('PBT-03: guaranteedDrops always present in every drop', () => {
    const { world } = build(12345);
    // lt_gnoll_warrior has gnoll_fang as guaranteed
    let withFang = 0;
    const N = 1000;
    for (let i = 0; i < N; i++) {
      const drop = world.rollLoot('lt_gnoll_warrior');
      if (drop.items.some((it) => it.definitionId === 'gnoll_fang')) {
        withFang += 1;
      }
    }
    expect(withFang).toBe(N);
  });

  it('PBT-03: gold always within [min, max] inclusive', () => {
    const { world, data } = build(67890);
    const table = data.getLootTable('lt_gnoll_warrior')!;
    const range = table.goldRange!;
    let outOfRange = 0;
    const N = 5000;
    for (let i = 0; i < N; i++) {
      const drop = world.rollLoot('lt_gnoll_warrior');
      if (drop.gold < range.min || drop.gold > range.max) outOfRange += 1;
    }
    expect(outOfRange).toBe(0);
  });

  it('PBT-03: randomDrops occurrence rate within ±5% of declared chance over 10k samples', () => {
    const { world, data } = build(424242);
    const table = data.getLootTable('lt_skeleton')!;
    const target = table.randomDrops[0];   // first random entry
    if (!target) return;
    const declaredChance = target.chance;
    const N = 10_000;
    let hits = 0;
    for (let i = 0; i < N; i++) {
      const drop = world.rollLoot('lt_skeleton');
      if (drop.items.some((it) => it.definitionId === target.itemId)) hits += 1;
    }
    const observed = hits / N;
    expect(Math.abs(observed - declaredChance)).toBeLessThan(0.05);
  });
});
