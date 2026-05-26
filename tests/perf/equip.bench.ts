import { bench, describe } from 'vitest';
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
import { EquipmentSlot } from '@/data/types';

function fullEquippedSystem(): CharacterSystem {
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
  sys.initNewCharacter('warrior', 'BenchHero');
  // Pre-load inventory with the jerkin so the benchmark exercises equip swap
  sys.addItemToInventory('leather_jerkin');
  return sys;
}

describe('CharacterSystem.equip — performance', () => {
  bench(
    'equip leather_jerkin (NFR-U2-PERF-01: <10ms p99 target)',
    () => {
      const sys = fullEquippedSystem();
      const inv = sys.getInventory();
      let idx = -1;
      for (let i = 0; i < inv.containers.length; i++) {
        if (inv.containers[i]?.definitionId === 'leather_jerkin') {
          idx = i;
          break;
        }
      }
      if (idx >= 0) {
        sys.equip({ kind: 'container', index: idx }, EquipmentSlot.CHEST);
      }
    },
    { iterations: 200 },
  );
});
