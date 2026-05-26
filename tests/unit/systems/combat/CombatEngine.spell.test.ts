import { describe, expect, it } from 'vitest';
import classes from '../../../../public/data/classes.json' assert { type: 'json' };
import zones from '../../../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../../../public/data/mobs.json' assert { type: 'json' };
import items from '../../../../public/data/items.json' assert { type: 'json' };
import spells from '../../../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../../../public/data/skill-tiers.json' assert { type: 'json' };
import automationAbilities from '../../../../public/data/automation-abilities.json' assert { type: 'json' };

import { CombatEngine } from '@/systems/combat/CombatEngine';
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
  character.initNewCharacter('magician', 'Sparky');
  const world = new WorldSystem(bus, state, data, character, sequenceRng([0.5]));
  const combat = new CombatEngine(bus, state, data, character, world, sequenceRng([0.5]));
  return { combat, world, character };
}

describe('CombatEngine — castSpell', () => {
  it('rejects when no spell memorized in slot', () => {
    const { combat } = build();
    // Slot 5 should be empty (only slot 0 is pre-filled at init)
    const result = combat.castSpell(5);
    expect(result.ok).toBe(false);
  });

  it('rejects when out of mana', () => {
    const { combat, character } = build();
    character.modifyMP(-character.getMaxMP());
    expect(character.getCurrentMP()).toBe(0);
    const result = combat.castSpell(0);
    expect(result.ok).toBe(false);
  });

  it('consumes mana on cast start', () => {
    const { combat, character } = build();
    const beforeMP = character.getCurrentMP();
    const result = combat.castSpell(0);
    expect(result.ok).toBe(true);
    expect(character.getCurrentMP()).toBeLessThan(beforeMP);
  });

  it('rejects a second cast while one is active', () => {
    const { combat } = build();
    const first = combat.castSpell(0);
    expect(first.ok).toBe(true);
    const second = combat.castSpell(0);
    expect(second.ok).toBe(false);
  });
});
