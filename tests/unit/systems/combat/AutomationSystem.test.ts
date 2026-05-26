import { describe, expect, it, beforeEach } from 'vitest';
import classes from '../../../../public/data/classes.json' assert { type: 'json' };
import zones from '../../../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../../../public/data/mobs.json' assert { type: 'json' };
import items from '../../../../public/data/items.json' assert { type: 'json' };
import spells from '../../../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../../../public/data/skill-tiers.json' assert { type: 'json' };
import automationAbilities from '../../../../public/data/automation-abilities.json' assert { type: 'json' };

import { AutomationSystem } from '@/systems/combat/AutomationSystem';
import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { DataManager } from '@/data/DataManager';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { GameEvent } from '@/core/GameEvents';
import { AutomationAbilityIds } from '@/data/types';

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
  character.initNewCharacter('warrior', 'Aenor');
  const automation = new AutomationSystem(bus, state, data, character);
  return { automation, character, bus, state };
}

describe('AutomationSystem.purchaseAbility', () => {
  it('rejects when AP balance insufficient', () => {
    const { automation } = build();
    expect(automation.getApBalance()).toBe(0);
    const result = automation.purchaseAbility(AutomationAbilityIds.AUTO_ATTACK);
    expect(result.ok).toBe(false);
  });

  it('rejects when level requirement not met', () => {
    const { automation, state } = build();
    state.automation = { apBalance: 1000, unlockedAbilities: [], campScriptActive: false, totalKills: 0 } as unknown as Record<string, unknown>;
    // Player at level 1; auto_attack requires level 5
    const result = automation.purchaseAbility(AutomationAbilityIds.AUTO_ATTACK);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('level_too_low');
  });

  it('rejects when prerequisites are missing', () => {
    const { automation, state, character } = build();
    state.automation = { apBalance: 1000, unlockedAbilities: [], campScriptActive: false, totalKills: 0 } as unknown as Record<string, unknown>;
    // Manually bump level to 10
    character.getCharacter().level = 10;
    // auto_pull requires auto_attack as prereq
    const result = automation.purchaseAbility(AutomationAbilityIds.AUTO_PULL);
    expect(result.ok).toBe(false);
  });

  it('succeeds when AP, level, and prerequisites are all satisfied', () => {
    const { automation, state, character } = build();
    state.automation = { apBalance: 1000, unlockedAbilities: [], campScriptActive: false, totalKills: 0 } as unknown as Record<string, unknown>;
    character.getCharacter().level = 30;
    const result = automation.purchaseAbility(AutomationAbilityIds.AUTO_ATTACK);
    expect(result.ok).toBe(true);
    expect(automation.isAbilityUnlocked(AutomationAbilityIds.AUTO_ATTACK)).toBe(true);
    expect(automation.getApBalance()).toBe(990);
  });
});

describe('AutomationSystem.toggleCampScript', () => {
  it('rejects when camp_script not unlocked', () => {
    const { automation } = build();
    const result = automation.toggleCampScript();
    expect(result.ok).toBe(false);
  });

  it('toggles when unlocked', () => {
    const { automation, state, character } = build();
    state.automation = {
      apBalance: 200,
      unlockedAbilities: [
        AutomationAbilityIds.AUTO_ATTACK,
        AutomationAbilityIds.AUTO_PULL,
        AutomationAbilityIds.AUTO_REST,
        AutomationAbilityIds.CAMP_SCRIPT,
      ],
      campScriptActive: false,
      totalKills: 0,
    } as unknown as Record<string, unknown>;
    character.getCharacter().level = 30;
    expect(automation.isCampScriptActive()).toBe(false);
    automation.toggleCampScript();
    expect(automation.isCampScriptActive()).toBe(true);
    automation.toggleCampScript();
    expect(automation.isCampScriptActive()).toBe(false);
  });
});

describe('AutomationSystem AP earning', () => {
  it('earns AP when XP_GAINED fires with progression source', () => {
    const { bus, automation } = build();
    bus.emit(GameEvent.XP_GAINED, { amount: 500, source: 'progression' });
    expect(automation.getApBalance()).toBe(5);   // 1% of 500
  });

  it('does not earn AP from debt_payment source', () => {
    const { bus, automation } = build();
    bus.emit(GameEvent.XP_GAINED, { amount: 500, source: 'debt_payment' });
    expect(automation.getApBalance()).toBe(0);
  });
});
