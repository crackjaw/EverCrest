import { bench, describe } from 'vitest';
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

function fullyLoadedWorld(): WorldSystem {
  const data = new DataManager();
  data.validateAllData({
    json: {
      get: (key) => ({ classes, zones, mobs, items, spells, 'loot-tables': lootTables, 'skill-tiers': skillTiers } as Record<string, unknown>)[key],
    },
  });
  const state = new GameState();
  const bus = new EventBus();
  const character = new CharacterSystem(bus, state, data);
  character.initNewCharacter('warrior', 'BenchHero');
  const world = new WorldSystem(bus, state, data, character, mulberry32(777));
  world.enterZone('blackburrow');   // populated zone with aggressive mobs + assists
  return world;
}

describe('WorldSystem.tick — performance', () => {
  bench(
    'tick over a populated zone (NFR-U3-PERF-01: <5ms p99 target)',
    () => {
      const world = fullyLoadedWorld();
      world.tick();
    },
    { iterations: 200 },
  );
});
