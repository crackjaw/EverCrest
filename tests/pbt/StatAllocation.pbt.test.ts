import { describe, it } from 'vitest';
import fc from 'fast-check';
import classes from '../../public/data/classes.json' assert { type: 'json' };
import zones from '../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../public/data/mobs.json' assert { type: 'json' };
import items from '../../public/data/items.json' assert { type: 'json' };
import spells from '../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../public/data/skill-tiers.json' assert { type: 'json' };
import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { DataManager } from '@/data/DataManager';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { xpToNext } from '@/systems/character/Formulas';

function freshSystem(): CharacterSystem {
  const data = new DataManager();
  data.validateAllData({
    json: {
      get: (key) => {
        const map: Record<string, unknown> = {
          classes,
          zones,
          mobs,
          items,
          spells,
          'loot-tables': lootTables,
          'skill-tiers': skillTiers,
        };
        return map[key];
      },
    },
  });
  const state = new GameState();
  const bus = new EventBus();
  const sys = new CharacterSystem(bus, state, data);
  sys.initNewCharacter('warrior', 'Aenor');
  return sys;
}

describe('Stat allocation — properties', () => {
  it('PBT-03: unallocatedStatPoints invariant ≥ 0 after any sequence of allocations', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom('str', 'sta', 'int', 'wis', 'agi', 'dex', 'cha'), {
          maxLength: 20,
        }),
        (allocs) => {
          const sys = freshSystem();
          // Grant a few levels worth of points to allocate
          for (let i = 0; i < 5; i++) {
            sys.addExperience(xpToNext(sys.getCurrentLevel()));
          }
          for (const stat of allocs) {
            const before = sys.getUnallocatedStatPoints();
            const result = sys.allocateStatPoint(stat as never);
            const after = sys.getUnallocatedStatPoints();
            if (result.ok) {
              if (after !== before - 1) return false;
            } else if (after < 0) {
              return false;
            }
          }
          return sys.getUnallocatedStatPoints() >= 0;
        },
      ),
      { numRuns: 100 },
    );
  });
});
