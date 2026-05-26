import { describe, it } from 'vitest';
import fc from 'fast-check';
import classes from '../../public/data/classes.json' assert { type: 'json' };
import zones from '../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../public/data/mobs.json' assert { type: 'json' };
import items from '../../public/data/items.json' assert { type: 'json' };
import spells from '../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../public/data/skill-tiers.json' assert { type: 'json' };
import automationAbilities from '../../public/data/automation-abilities.json' assert { type: 'json' };

import { AutomationSystem } from '@/systems/combat/AutomationSystem';
import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { DataManager } from '@/data/DataManager';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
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
  return { automation, character, state };
}

const ALL_ABILITIES = [
  AutomationAbilityIds.AUTO_ATTACK,
  AutomationAbilityIds.AUTO_PULL,
  AutomationAbilityIds.AUTO_REST,
  AutomationAbilityIds.AUTO_LOOT,
  AutomationAbilityIds.AUTO_SELL,
  AutomationAbilityIds.CAMP_SCRIPT,
] as const;

describe('Automation guards — properties', () => {
  it('PBT-03 (COMBAT-12): camp_script can only be unlocked when its prereqs are also unlocked', () => {
    fc.assert(
      fc.property(
        fc.subarray([...ALL_ABILITIES]),
        (preowned) => {
          const { automation, state, character } = build();
          character.getCharacter().level = 30;
          state.automation = {
            apBalance: 1_000_000,
            unlockedAbilities: [...preowned],
            campScriptActive: false,
            totalKills: 0,
          } as unknown as Record<string, unknown>;

          const result = automation.purchaseAbility(AutomationAbilityIds.CAMP_SCRIPT);
          const ok = result.ok;
          const requiredPrereqs = [
            AutomationAbilityIds.AUTO_ATTACK,
            AutomationAbilityIds.AUTO_PULL,
            AutomationAbilityIds.AUTO_REST,
          ];
          const prereqsSatisfied = requiredPrereqs.every((p) => preowned.includes(p));
          const alreadyOwned = preowned.includes(AutomationAbilityIds.CAMP_SCRIPT);
          // Purchase succeeds iff prereqs satisfied AND not already owned
          return ok === (prereqsSatisfied && !alreadyOwned);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('PBT-03: AP balance never goes negative after any sequence of purchases', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom(...ALL_ABILITIES), { maxLength: 30 }),
        (sequence) => {
          const { automation, state, character } = build();
          character.getCharacter().level = 60;
          state.automation = {
            apBalance: 1_000_000,
            unlockedAbilities: [],
            campScriptActive: false,
            totalKills: 0,
          } as unknown as Record<string, unknown>;
          for (const id of sequence) {
            automation.purchaseAbility(id);
          }
          return automation.getApBalance() >= 0;
        },
      ),
      { numRuns: 100 },
    );
  });
});
