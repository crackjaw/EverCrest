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
import { CORPSE_DESPAWN_MS } from '@/data/types';
import { sequenceRng } from '../../../helpers/rng';

function build() {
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
  const world = new WorldSystem(bus, state, data, character, sequenceRng([0]));
  return { world, character, state };
}

describe('Corpse lifecycle', () => {
  it('CORPSE_DESPAWN_MS is exactly 5 minutes', () => {
    expect(CORPSE_DESPAWN_MS).toBe(300_000);
  });

  it('lootCorpse returns item_not_found for unknown corpse', () => {
    const { world } = build();
    const result = world.lootCorpse('does-not-exist');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('item_not_found');
  });

  it('getCorpses returns a defensive copy', () => {
    const { world } = build();
    const a = world.getCorpses();
    a.push({
      id: 'fake',
      mobDefId: 'fake',
      zoneId: 'fake',
      diedAt: 0,
      expiresAt: 0,
      remainingLoot: [],
      remainingGold: 0,
    });
    const b = world.getCorpses();
    expect(b).toHaveLength(0);
  });
});
