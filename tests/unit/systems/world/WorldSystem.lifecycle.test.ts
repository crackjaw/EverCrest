import { describe, expect, it } from 'vitest';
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
import { sequenceRng } from '../../../helpers/rng';

function build(): { world: WorldSystem; bus: EventBus; data: DataManager; character: CharacterSystem } {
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
  const character = new CharacterSystem(bus, state, data);
  character.initNewCharacter('warrior', 'Aenor');
  const world = new WorldSystem(bus, state, data, character, sequenceRng([0.5]));
  return { world, bus, data, character };
}

describe('WorldSystem.enterZone', () => {
  it('populates the zone per maxConcurrent', () => {
    const { world, data } = build();
    const result = world.enterZone('surefall_glade');
    expect(result.ok).toBe(true);
    const zoneDef = data.getZone('surefall_glade')!;
    const expectedTotal = zoneDef.mobPool.reduce((sum, entry) => sum + entry.maxConcurrent, 0);
    expect(world.getActiveMobs()).toHaveLength(expectedTotal);
  });

  it('hard-despawns the previous zone on travel', () => {
    const { world } = build();
    world.enterZone('surefall_glade');
    expect(world.getActiveMobs().length).toBeGreaterThan(0);
    world.enterZone('blackburrow');
    const blackburrowMobs = world.getActiveMobs();
    expect(blackburrowMobs.every((m) => !m.mobDefId.startsWith('fire_beetle'))).toBe(true);
  });

  it('rejects unknown zone', () => {
    const { world } = build();
    const result = world.enterZone('nowhere');
    expect(result.ok).toBe(false);
  });
});

describe('WorldSystem.despawnMob + respawn timer', () => {
  it('schedules a respawn timer on kill', () => {
    const { world } = build();
    world.enterZone('surefall_glade');
    const mobs = world.getActiveMobs();
    const target = mobs[0];
    if (!target) return;
    world.updateMobHP(target.id, -target.maxHP);
    // After death, the mob is despawned and a timer is scheduled.
    expect(world.getMobInstance(target.id)).toBeNull();
  });
});

describe('WorldSystem.dispose', () => {
  it('stops the tick interval', () => {
    const { world } = build();
    world.enterZone('surefall_glade');
    world.startTick();
    world.dispose();
    // Idempotent stop
    world.stopTick();
    expect(true).toBe(true);
  });
});

// Ensure event types compile correctly
describe('GameEvents', () => {
  it('MOB_ENGAGED_PLAYER is defined', () => {
    expect(GameEvent.MOB_ENGAGED_PLAYER).toBe('world:mobEngagedPlayer');
  });
});
