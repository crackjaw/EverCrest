import { describe, expect, it, vi } from 'vitest';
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
import { GameEvent } from '@/core/GameEvents';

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
  return { data, state, bus, character };
}

describe('WorldSystem.aggro', () => {
  it('does not engage when no aggressive mobs are present', () => {
    const { data, state, bus, character } = build();
    // Force random to never trigger aggro
    const world = new WorldSystem(bus, state, data, character, () => 1);
    world.enterZone('surefall_glade');
    const engaged = vi.fn();
    bus.on(GameEvent.MOB_ENGAGED_PLAYER, engaged);
    // Force the aggro tick by manually invoking tick after advancing time
    world.tick();
    // No engagement because random returned 1 (always >= chance)
    expect(engaged).not.toHaveBeenCalled();
  });

  it('emits MOB_ENGAGED_PLAYER when an aggressive mob is in zone and random rolls low', () => {
    const { data, state, bus, character } = build();
    // Random returns 0 → every roll passes
    const world = new WorldSystem(bus, state, data, character, () => 0);
    world.enterZone('blackburrow');   // gnolls are aggressive
    const engaged = vi.fn();
    bus.on(GameEvent.MOB_ENGAGED_PLAYER, engaged);
    // Force aggroTimer to fire on next tick
    (state.world as unknown as { aggroTimer: { lastTickAt: number } }).aggroTimer.lastTickAt = 0;
    world.tick();
    expect(engaged).toHaveBeenCalled();
  });
});
