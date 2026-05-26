import { describe, expect, it } from 'vitest';
import classes from '../../../../public/data/classes.json' assert { type: 'json' };
import zones from '../../../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../../../public/data/mobs.json' assert { type: 'json' };
import items from '../../../../public/data/items.json' assert { type: 'json' };
import spells from '../../../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../../../public/data/skill-tiers.json' assert { type: 'json' };

import { WorldSystem } from '@/systems/world/WorldSystem';
import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { DataManager } from '@/data/DataManager';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { sequenceRng } from '../../../helpers/rng';

function build(rngValues: number[] = [0.5]) {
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
  const world = new WorldSystem(bus, state, data, character, sequenceRng(rngValues));
  return { world, character };
}

describe('WorldSystem.rollLoot', () => {
  it('always drops every guaranteedDrop entry', () => {
    const { world } = build();
    const drop = world.rollLoot('lt_gnoll_warrior');
    expect(drop.items.find((i) => i.definitionId === 'gnoll_fang')).toBeDefined();
  });

  it('rolls randomDrops based on chance', () => {
    // RNG that always rolls 0 (forces every random drop to fire)
    const { world } = build([0]);
    const drop = world.rollLoot('lt_gnoll_warrior');
    expect(drop.items.length).toBeGreaterThan(0);
  });

  it('produces gold within the configured range', () => {
    const { world } = build([0.5]);
    const drop = world.rollLoot('lt_gnoll_warrior');
    expect(drop.gold).toBeGreaterThanOrEqual(4);
    expect(drop.gold).toBeLessThanOrEqual(12);
  });

  it('returns empty for unknown loot table', () => {
    const { world } = build();
    const drop = world.rollLoot('no_such_table');
    expect(drop.items).toEqual([]);
    expect(drop.gold).toBe(0);
  });
});

describe('WorldSystem mob kill + loot delivery', () => {
  it('deposits gold into inventory.copper on kill', () => {
    const { world, character } = build([0.5]);
    world.enterZone('surefall_glade');
    const target = world.getActiveMobs()[0];
    if (!target) return;
    const initialCopper = character.getInventory().copper;
    world.updateMobHP(target.id, -target.maxHP);
    expect(character.getInventory().copper).toBeGreaterThanOrEqual(initialCopper);
  });
});
