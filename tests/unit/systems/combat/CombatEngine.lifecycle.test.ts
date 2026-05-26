import { describe, expect, it, vi } from 'vitest';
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
import { GameEvent } from '@/core/GameEvents';
import { sequenceRng } from '../../../helpers/rng';

function build(rng: number[] = [0.5]) {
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
  character.initNewCharacter('warrior', 'Aenor');
  const world = new WorldSystem(bus, state, data, character, sequenceRng([0.5]));
  const combat = new CombatEngine(bus, state, data, character, world, sequenceRng(rng));
  return { combat, world, character, bus, state };
}

describe('CombatEngine — lifecycle', () => {
  it('starts not in combat', () => {
    const { combat } = build();
    expect(combat.isInCombat()).toBe(false);
  });

  it('startCombat sets target and emits COMBAT_STARTED', () => {
    const { combat, world, bus } = build();
    world.enterZone('surefall_glade');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    const handler = vi.fn();
    bus.on(GameEvent.COMBAT_STARTED, handler);
    combat.startCombat(mob.id);
    expect(combat.isInCombat()).toBe(true);
    expect(handler).toHaveBeenCalledWith({ mobInstanceId: mob.id });
  });

  it('endCombat clears state and emits COMBAT_ENDED', () => {
    const { combat, world, bus } = build();
    world.enterZone('surefall_glade');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    combat.startCombat(mob.id);
    const handler = vi.fn();
    bus.on(GameEvent.COMBAT_ENDED, handler);
    combat.endCombat('fled');
    expect(combat.isInCombat()).toBe(false);
    expect(handler).toHaveBeenCalledWith({ reason: 'fled' });
  });

  it('ZONE_CHANGED ends combat (force-zone / WO-03)', () => {
    const { combat, world } = build();
    world.enterZone('surefall_glade');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    combat.startCombat(mob.id);
    world.travelTo('blackburrow');
    expect(combat.isInCombat()).toBe(false);
  });

  it('MOB_ENGAGED_PLAYER auto-starts combat', () => {
    const { combat, world, bus } = build();
    world.enterZone('blackburrow');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    bus.emit(GameEvent.MOB_ENGAGED_PLAYER, { mobInstanceId: mob.id, reason: 'aggro' });
    expect(combat.isInCombat()).toBe(true);
  });

  it('pause()/resume() are idempotent', () => {
    const { combat } = build();
    combat.pause();
    combat.pause();
    expect(combat.isPaused()).toBe(true);
    combat.resume();
    combat.resume();
    expect(combat.isPaused()).toBe(false);
  });
});
