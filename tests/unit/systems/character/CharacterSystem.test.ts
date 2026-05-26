import { describe, expect, it, beforeEach } from 'vitest';
import classes from '../../../../public/data/classes.json' assert { type: 'json' };
import zones from '../../../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../../../public/data/mobs.json' assert { type: 'json' };
import items from '../../../../public/data/items.json' assert { type: 'json' };
import spells from '../../../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../../../public/data/skill-tiers.json' assert { type: 'json' };
import automationAbilities from '../../../../public/data/automation-abilities.json' assert { type: 'json' };

import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { DataManager } from '@/data/DataManager';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { EquipmentSlot } from '@/data/types';

import { xpToNext } from '@/systems/character/Formulas';

function buildSystem(): { sys: CharacterSystem; state: GameState; bus: EventBus; data: DataManager } {
  const data = new DataManager();
  const cache = {
    json: {
      get: (key: string) => {
        const map: Record<string, unknown> = {
          classes,
          zones,
          mobs,
          items,
          spells,
          'loot-tables': lootTables,
          'skill-tiers': skillTiers,
          'automation-abilities': automationAbilities,
        };
        return map[key];
      },
    },
  };
  data.validateAllData(cache);
  const state = new GameState();
  const bus = new EventBus();
  const sys = new CharacterSystem(bus, state, data);
  return { sys, state, bus, data };
}

describe('CharacterSystem.initNewCharacter', () => {
  it('initializes a Warrior with starting equipment and full HP', () => {
    const { sys } = buildSystem();
    const result = sys.initNewCharacter('warrior', 'Aenor');
    expect(result.ok).toBe(true);
    const c = sys.getCharacter();
    expect(c.classId).toBe('warrior');
    expect(c.level).toBe(1);
    expect(c.currentHP).toBe(sys.getMaxHP());
    expect(c.currentMP).toBe(0);
    const inv = sys.getInventory();
    expect(inv.containers[0]).not.toBeNull();
  });

  it('rejects invalid names', () => {
    const { sys } = buildSystem();
    const result = sys.initNewCharacter('warrior', 'X');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('invalid_name');
  });

  it('rejects unknown class', () => {
    const { sys } = buildSystem();
    const result = sys.initNewCharacter('cleric' as 'warrior', 'Aenor');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('class_not_found');
  });

  it('initializes a Magician with mana and a starting spell', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('magician', 'Sparky');
    const c = sys.getCharacter();
    expect(c.classId).toBe('magician');
    expect(sys.getMaxMP()).toBeGreaterThan(0);
    expect(c.knownSpells.length).toBeGreaterThan(0);
    expect(c.memorizedSpells[0]).toBe(c.knownSpells[0]);
  });
});

describe('CharacterSystem.addExperience', () => {
  it('triggers a level-up when XP threshold reached', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('warrior', 'Aenor');
    const level1Threshold = xpToNext(1);
    const result = sys.addExperience(level1Threshold);
    expect(result?.newLevel).toBe(2);
    expect(sys.getCharacter().unallocatedStatPoints).toBe(3);
  });

  it('pays down debt before progressing', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('warrior', 'Aenor');
    sys.applyDeathPenalty();
    const c = sys.getCharacter();
    const debtAmount = c.experienceDebt;
    expect(debtAmount).toBeGreaterThan(0);
    sys.respawn();
    sys.addExperience(debtAmount + 50);
    expect(sys.getCharacter().experienceDebt).toBe(0);
    expect(sys.getCharacter().experience).toBe(50);
  });
});

describe('CharacterSystem.equip', () => {
  it('rejects equip when class-restricted', () => {
    const { sys, data } = buildSystem();
    sys.initNewCharacter('magician', 'Sparky');
    // Try to equip a leather jerkin (warrior/druid only); first add it to inventory
    const added = sys.addItemToInventory('leather_jerkin');
    expect(added.ok).toBe(true);
    // Find the container slot it ended up in
    const inv = sys.getInventory();
    let foundIndex = -1;
    for (let i = 0; i < inv.containers.length; i++) {
      if (inv.containers[i]?.definitionId === 'leather_jerkin') {
        foundIndex = i;
        break;
      }
    }
    if (foundIndex >= 0) {
      const result = sys.equip(
        { kind: 'container', index: foundIndex },
        EquipmentSlot.CHEST,
      );
      expect(result.ok).toBe(false);
    }
    expect(data).toBeDefined();
  });

  it('equips a valid item and recalculates HP', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('warrior', 'Aenor');
    const baseMaxHP = sys.getMaxHP();
    sys.addItemToInventory('leather_jerkin');
    const inv = sys.getInventory();
    let idx = -1;
    for (let i = 0; i < inv.containers.length; i++) {
      if (inv.containers[i]?.definitionId === 'leather_jerkin') {
        idx = i;
        break;
      }
    }
    const result = sys.equip({ kind: 'container', index: idx }, EquipmentSlot.CHEST);
    expect(result.ok).toBe(true);
    expect(sys.getMaxHP()).toBeGreaterThan(baseMaxHP);
  });
});

describe('CharacterSystem.allocateStatPoints', () => {
  it('rejects allocation when no points available', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('warrior', 'Aenor');
    const result = sys.allocateStatPoint('str' as never);
    expect(result.ok).toBe(false);
  });

  it('allocates after a level-up', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('warrior', 'Aenor');
    sys.addExperience(xpToNext(1));
    expect(sys.getUnallocatedStatPoints()).toBe(3);
    const result = sys.allocateStatPoints({ str: 2, sta: 1 });
    expect(result.ok).toBe(true);
    expect(sys.getUnallocatedStatPoints()).toBe(0);
  });
});

describe('CharacterSystem.memorizeSpell', () => {
  it('memorizes a known spell into a valid slot', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('druid', 'Greenwarden');
    const knownSpell = sys.getCharacter().knownSpells[0];
    const result = sys.memorizeSpell(knownSpell, 2);
    expect(result.ok).toBe(true);
    expect(sys.getCharacter().memorizedSpells[2]).toBe(knownSpell);
  });

  it('rejects unknown spells', () => {
    const { sys } = buildSystem();
    sys.initNewCharacter('druid', 'Greenwarden');
    const result = sys.memorizeSpell('not_a_real_spell', 0);
    expect(result.ok).toBe(false);
  });
});

