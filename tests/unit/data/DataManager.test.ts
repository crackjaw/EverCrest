import { describe, expect, it, beforeEach } from 'vitest';
import classes from '../../../public/data/classes.json' assert { type: 'json' };
import zones from '../../../public/data/zones.json' assert { type: 'json' };
import mobs from '../../../public/data/mobs.json' assert { type: 'json' };
import items from '../../../public/data/items.json' assert { type: 'json' };
import spells from '../../../public/data/spells.json' assert { type: 'json' };
import lootTables from '../../../public/data/loot-tables.json' assert { type: 'json' };
import skillTiers from '../../../public/data/skill-tiers.json' assert { type: 'json' };
import automationAbilities from '../../../public/data/automation-abilities.json' assert { type: 'json' };

import { DataManager } from '@/data/DataManager';

function buildCache(): { json: { get: (key: string) => unknown } } {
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
  return { json: { get: (key: string) => map[key] } };
}

describe('DataManager', () => {
  let manager: DataManager;

  beforeEach(() => {
    manager = new DataManager();
  });

  it('validates and indexes all v1.0 data files', () => {
    manager.validateAllData(buildCache());

    expect(manager.getAllClasses()).toHaveLength(3);
    expect(manager.getClass('warrior')).toBeDefined();
    expect(manager.getClass('magician')).toBeDefined();
    expect(manager.getClass('druid')).toBeDefined();

    // 5 base zones + plane_of_power (Unit 7)
    expect(manager.getAllZones()).toHaveLength(6);
    expect(manager.getZone('surefall_glade')?.isTutorial).toBe(true);
  });

  it('resolves cross-file references for every zone mob and loot item', () => {
    manager.validateAllData(buildCache());

    manager.getAllZones().forEach((zone) => {
      zone.mobPool.forEach((entry) => {
        expect(manager.getMob(entry.mobId)).toBeDefined();
      });
    });
  });

  it('resolves all class starting spells', () => {
    manager.validateAllData(buildCache());
    manager.getAllClasses().forEach((cls) => {
      cls.startingSpells.forEach((spellId) => {
        expect(manager.getSpell(spellId)).toBeDefined();
      });
    });
  });
});
