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

function freshSystem(classId: 'warrior' | 'magician' | 'druid'): {
  sys: CharacterSystem;
  data: DataManager;
} {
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
  sys.initNewCharacter(classId, 'Tester');
  return { sys, data };
}

describe('Skill progression — properties', () => {
  it('PBT-03: skill value never exceeds skill cap regardless of practice sequence', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 200 }),
        fc.constantFrom('1h_slashing', '1h_blunt', 'taunt'),
        (practiceCount, skillId) => {
          const { sys, data } = freshSystem('warrior');
          for (let i = 0; i < practiceCount; i++) {
            sys.practiceSkill(skillId);
          }
          const value = sys.getSkillValue(skillId);
          const cap = data.getSkillCap('warrior', skillId, sys.getCurrentLevel());
          return value <= cap;
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-03: skill value is monotonically non-decreasing across practices', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 50 }), (practiceCount) => {
        const { sys } = freshSystem('warrior');
        let last = sys.getSkillValue('1h_slashing');
        for (let i = 0; i < practiceCount; i++) {
          sys.practiceSkill('1h_slashing');
          const next = sys.getSkillValue('1h_slashing');
          if (next < last) return false;
          last = next;
        }
        return true;
      }),
      { numRuns: 100 },
    );
  });
});
