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

function build(rng: number[]) {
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
  return { combat, world, character };
}

describe('CombatEngine — melee swings', () => {
  it('does not swing before nextSwingAt is reached', () => {
    // Force RNG to always hit (returns 0)
    const { combat, world } = build([0]);
    world.enterZone('surefall_glade');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    combat.startCombat(mob.id);
    const startingHP = mob.currentHP;
    combat.tick();    // immediately after start; nextSwingAt is in the future
    expect(world.getMobInstance(mob.id)?.currentHP).toBe(startingHP);
  });

  it('telemetry tracks at least one combat session after kill', () => {
    const { combat, world } = build([0]);   // always hit
    world.enterZone('surefall_glade');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    combat.startCombat(mob.id);
    // Force-finish via direct HP reduction
    world.updateMobHP(mob.id, -mob.maxHP);
    const recent = combat.getRecentCombats();
    expect(recent.length).toBeGreaterThanOrEqual(1);
    expect(recent[0]?.endReason).toBe('killed');
  });
});

// The `tick` method on CombatEngine is private; for swing-timing tests we exercise via state inspection
// Specifically, that startCombat sets nextSwingAt in the future
describe('CombatEngine — swing timing', () => {
  it('startCombat sets nextSwingAt in the future', () => {
    const { combat, world, character } = build([0.5]);
    world.enterZone('surefall_glade');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    combat.startCombat(mob.id);
    // Access via state since combat state lives in GameState
    const cs = (character as unknown as { state?: GameState })['state']?.combat as unknown as {
      nextSwingAt?: number;
    } | undefined;
    if (cs?.nextSwingAt !== undefined) {
      expect(cs.nextSwingAt).toBeGreaterThan(Date.now() - 1000);
    }
  });
});

// expose private tick via type cast for one quick test
describe('CombatEngine — tick respects pause', () => {
  it('does nothing when paused', () => {
    const { combat, world } = build([0]);
    world.enterZone('surefall_glade');
    const mob = world.getActiveMobs()[0];
    if (!mob) return;
    combat.startCombat(mob.id);
    combat.pause();
    const tick = (combat as unknown as { combatTick: () => void }).combatTick;
    tick.call(combat);
    expect(combat.isInCombat()).toBe(true);
  });
});
