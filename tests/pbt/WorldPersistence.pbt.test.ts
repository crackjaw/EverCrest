import { describe, it } from 'vitest';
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

function freshWorld() {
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

describe('World persistence — properties', () => {
  it('PBT-02: serializeWorld → applyLoaded re-populates the same zone with full mob pool', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('surefall_glade', 'blackburrow', 'everfrost'),
        (zoneId) => {
          // First instance: enter the zone, serialize
          const a = freshWorld();
          a.world.enterZone(zoneId);
          const serialized = a.world.serializeWorld();

          // Second instance: apply the serialized state
          const b = freshWorld();
          b.world.applyLoaded(serialized);

          const zoneDef = a.data.getZone(zoneId)!;
          for (const entry of zoneDef.mobPool) {
            const count = b.world.getActiveMobs().filter((m) => m.mobDefId === entry.mobId).length;
            if (count !== entry.maxConcurrent) return false;
          }
          return true;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-02: serializeWorld preserves activeZoneId', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('surefall_glade', 'blackburrow', 'everfrost', 'highpass_hold', 'kithicor_forest'),
        (zoneId) => {
          const { world } = freshWorld();
          world.enterZone(zoneId);
          const s = world.serializeWorld();
          return s.activeZoneId === zoneId;
        },
      ),
      { numRuns: 100 },
    );
  });
});
