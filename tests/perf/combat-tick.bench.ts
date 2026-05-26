import { bench, describe } from 'vitest';
import classes from '../../public/data/classes.json' assert { type: 'json' };
import zones from '../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../public/data/mobs.json' assert { type: 'json' };
import items from '../../public/data/items.json' assert { type: 'json' };
import spells from '../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../public/data/skill-tiers.json' assert { type: 'json' };
import automationAbilities from '../../public/data/automation-abilities.json' assert { type: 'json' };

import { CombatEngine } from '@/systems/combat/CombatEngine';
import { WorldSystem } from '@/systems/world/WorldSystem';
import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { DataManager } from '@/data/DataManager';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { mulberry32 } from '../helpers/rng';

function buildActiveCombat(): { combat: CombatEngine } {
  const data = new DataManager();
  data.validateAllData({
    json: {
      get: (key) => ({
        classes, zones, mobs, items, spells,
        'loot-tables': lootTables,
        'skill-tiers': skillTiers,
        'automation-abilities': automationAbilities,
      } as Record<string, unknown>)[key],
    },
  });
  const state = new GameState();
  const bus = new EventBus();
  const character = new CharacterSystem(bus, state, data);
  character.initNewCharacter('warrior', 'BenchHero');
  const world = new WorldSystem(bus, state, data, character, mulberry32(123));
  const combat = new CombatEngine(bus, state, data, character, world, mulberry32(456));
  world.enterZone('blackburrow');
  const mob = world.getActiveMobs()[0];
  if (mob) combat.startCombat(mob.id);
  return { combat };
}

describe('CombatEngine.tick — performance', () => {
  bench(
    'combat tick over active combat (NFR-U4-PERF-01: <5ms p99 target)',
    () => {
      const { combat } = buildActiveCombat();
      const tick = (combat as unknown as { combatTick: () => void }).combatTick.bind(combat);
      tick();
    },
    { iterations: 200 },
  );
});
