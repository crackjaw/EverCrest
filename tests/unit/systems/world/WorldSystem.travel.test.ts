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
  const world = new WorldSystem(bus, state, data, character, sequenceRng([0.5]));
  return { world, character };
}

describe('WorldSystem.travelTo', () => {
  it('allows travel to an adjacent zone with no unlock condition', () => {
    const { world } = build();
    world.enterZone('surefall_glade');
    const result = world.travelTo('blackburrow');
    expect(result.ok).toBe(true);
  });

  it('blocks travel to a level-gated zone when underleveled', () => {
    const { world } = build();
    world.enterZone('blackburrow');     // level 5-15; player is level 1
    const result = world.travelTo('everfrost');   // requires level 12
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('level_too_low');
  });

  it('rejects travel to a non-connected zone', () => {
    const { world } = build();
    world.enterZone('surefall_glade');
    const result = world.travelTo('kithicor_forest');
    expect(result.ok).toBe(false);
  });

  it('allows travel back to the source zone', () => {
    const { world } = build();
    world.enterZone('surefall_glade');
    world.travelTo('blackburrow');
    const result = world.travelTo('surefall_glade');
    expect(result.ok).toBe(true);
  });
});
