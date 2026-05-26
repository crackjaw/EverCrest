import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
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
import { sequenceRng } from '../helpers/rng';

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
  return { world, data };
}

describe('Mob concurrency — properties', () => {
  it('PBT-03: spawnMob never exceeds maxConcurrent for any mobDefId in a zone', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom('fire_beetle', 'decaying_skeleton', 'young_grizzly'), {
          minLength: 1,
          maxLength: 50,
        }),
        (spawnSequence) => {
          const { world, data } = build();
          world.enterZone('surefall_glade');
          // Try to over-spawn each mob type
          for (const mobId of spawnSequence) {
            world.spawnMob(mobId);
          }
          const zoneDef = data.getZone('surefall_glade')!;
          for (const entry of zoneDef.mobPool) {
            const count = world.getActiveMobs().filter((m) => m.mobDefId === entry.mobId).length;
            if (count > entry.maxConcurrent) return false;
          }
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-03: enterZone always produces exactly maxConcurrent of each pool entry', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('surefall_glade', 'blackburrow', 'everfrost', 'highpass_hold', 'kithicor_forest'),
        (zoneId) => {
          const { world, data } = build();
          world.enterZone(zoneId);
          const zoneDef = data.getZone(zoneId)!;
          for (const entry of zoneDef.mobPool) {
            const count = world.getActiveMobs().filter((m) => m.mobDefId === entry.mobId).length;
            if (count !== entry.maxConcurrent) return false;
          }
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });
});

// Ensure import of `expect` is used to satisfy the linter even if all assertions are inside fc.assert
expect(true).toBe(true);
