import { z } from 'zod';
import type {
  AutomationAbilityDefinition,
  CharacterClassId,
  ClassDefinition,
  ItemDefinition,
  LootTable,
  MobDefinition,
  SpellDefinition,
  ZoneDefinition,
} from './types';
import { ClassDefinitionSchema } from './schemas/ClassDefinition.schema';
import { ItemDefinitionSchema } from './schemas/ItemDefinition.schema';
import { LootTableSchema } from './schemas/LootTable.schema';
import { MobDefinitionSchema } from './schemas/MobDefinition.schema';
import { SpellDefinitionSchema } from './schemas/SpellDefinition.schema';
import { ZoneDefinitionSchema } from './schemas/ZoneDefinition.schema';
import { SkillTiersSchema, type SkillTiersData } from './schemas/SkillTiers.schema';
import { AutomationAbilitiesSchema } from './schemas/AutomationAbilities.schema';
import { Logger } from '@/utils/Logger';

export interface DataCacheReader {
  json: { get: (key: string) => unknown };
}

export class DataValidationError extends Error {
  constructor(public readonly file: string, public readonly issues: z.ZodIssue[]) {
    super(`Data validation failed for ${file}: ${JSON.stringify(issues, null, 2)}`);
    this.name = 'DataValidationError';
  }
}

function validateArray<T>(
  schema: z.ZodTypeAny,
  raw: unknown,
  fileLabel: string,
  isDev: boolean,
): T[] {
  if (!Array.isArray(raw)) {
    const err = new DataValidationError(fileLabel, [
      { code: 'custom', path: [], message: 'Expected an array', fatal: true } as z.ZodIssue,
    ]);
    if (isDev) throw err;
    Logger.error('Data file is not an array; using empty list', { file: fileLabel });
    return [];
  }

  const valid: T[] = [];
  const issues: z.ZodIssue[] = [];
  raw.forEach((entry, idx) => {
    const result = schema.safeParse(entry);
    if (result.success) {
      valid.push(result.data as T);
    } else {
      result.error.issues.forEach((issue) =>
        issues.push({ ...issue, path: [idx, ...issue.path] }),
      );
    }
  });

  if (issues.length > 0) {
    if (isDev) {
      throw new DataValidationError(fileLabel, issues);
    }
    Logger.warn('Skipped invalid entries in data file', {
      file: fileLabel,
      skipped: issues.length,
    });
  }
  return valid;
}

export class DataManager {
  private classes = new Map<CharacterClassId, ClassDefinition>();
  private mobs = new Map<string, MobDefinition>();
  private items = new Map<string, ItemDefinition>();
  private spells = new Map<string, SpellDefinition>();
  private lootTables = new Map<string, LootTable>();
  private zones = new Map<string, ZoneDefinition>();
  private skillTiers: SkillTiersData = {};
  private automationAbilities: AutomationAbilityDefinition[] = [];

  validateAllData(cache: DataCacheReader): void {
    const isDev = import.meta.env.DEV;

    const classList = validateArray<ClassDefinition>(
      ClassDefinitionSchema,
      cache.json.get('classes'),
      'classes.json',
      isDev,
    );
    classList.forEach((c) => this.classes.set(c.id, c));

    const mobList = validateArray<MobDefinition>(
      MobDefinitionSchema,
      cache.json.get('mobs'),
      'mobs.json',
      isDev,
    );
    mobList.forEach((m) => this.mobs.set(m.id, m));

    const itemList = validateArray<ItemDefinition>(
      ItemDefinitionSchema,
      cache.json.get('items'),
      'items.json',
      isDev,
    );
    itemList.forEach((i) => this.items.set(i.id, i));

    const spellList = validateArray<SpellDefinition>(
      SpellDefinitionSchema,
      cache.json.get('spells'),
      'spells.json',
      isDev,
    );
    spellList.forEach((s) => this.spells.set(s.id, s));

    const lootList = validateArray<LootTable>(
      LootTableSchema,
      cache.json.get('loot-tables'),
      'loot-tables.json',
      isDev,
    );
    lootList.forEach((l) => this.lootTables.set(l.id, l));

    const zoneList = validateArray<ZoneDefinition>(
      ZoneDefinitionSchema,
      cache.json.get('zones'),
      'zones.json',
      isDev,
    );
    zoneList.forEach((z) => this.zones.set(z.id, z));

    // Skill tiers — single object (not an array). Missing entirely is tolerated;
    // a present-but-invalid entry still throws in dev.
    const rawSkillTiers = cache.json.get('skill-tiers');
    if (rawSkillTiers === undefined) {
      this.skillTiers = {};
    } else {
      const tiersResult = SkillTiersSchema.safeParse(rawSkillTiers);
      if (tiersResult.success) {
        this.skillTiers = tiersResult.data;
      } else {
        if (isDev) {
          throw new DataValidationError('skill-tiers.json', tiersResult.error.issues);
        }
        Logger.warn('skill-tiers.json invalid — no class can train skills', {
          issues: tiersResult.error.issues,
        });
        this.skillTiers = {};
      }
    }

    // Automation abilities. Missing entirely is tolerated.
    const rawAutomation = cache.json.get('automation-abilities');
    if (rawAutomation === undefined) {
      this.automationAbilities = [];
    } else {
      const automationResult = AutomationAbilitiesSchema.safeParse(rawAutomation);
      if (automationResult.success) {
        this.automationAbilities = automationResult.data as AutomationAbilityDefinition[];
      } else {
        if (isDev) {
          throw new DataValidationError('automation-abilities.json', automationResult.error.issues);
        }
        Logger.warn('automation-abilities.json invalid — no abilities will be purchasable', {
          issues: automationResult.error.issues,
        });
        this.automationAbilities = [];
      }
    }

    this.validateCrossReferences(isDev);
    Logger.info('DataManager initialized', {
      classes: this.classes.size,
      mobs: this.mobs.size,
      items: this.items.size,
      spells: this.spells.size,
      lootTables: this.lootTables.size,
      zones: this.zones.size,
      skillTierClasses: Object.keys(this.skillTiers).length,
    });
  }

  getSkillTier(classId: CharacterClassId, skillId: string): number {
    return this.skillTiers[classId]?.[skillId] ?? 0;
  }

  getSkillCap(classId: CharacterClassId, skillId: string, level: number): number {
    return Math.floor(level * this.getSkillTier(classId, skillId));
  }

  getAutomationAbilities(): readonly AutomationAbilityDefinition[] {
    return this.automationAbilities;
  }

  getAutomationAbility(id: string): AutomationAbilityDefinition | undefined {
    return this.automationAbilities.find((a) => a.id === id);
  }

  private validateCrossReferences(isDev: boolean): void {
    const errors: string[] = [];

    this.mobs.forEach((mob) => {
      if (!this.lootTables.has(mob.lootTableId)) {
        errors.push(`Mob ${mob.id} references missing loot table ${mob.lootTableId}`);
      }
      mob.assists.forEach((id) => {
        if (!this.mobs.has(id)) {
          errors.push(`Mob ${mob.id} assists missing mob ${id}`);
        }
      });
    });

    this.lootTables.forEach((table) => {
      const entries = [
        ...table.guaranteedDrops,
        ...table.randomDrops,
        ...table.rareDrops,
      ];
      entries.forEach((entry) => {
        if (!this.items.has(entry.itemId)) {
          errors.push(`Loot table ${table.id} references missing item ${entry.itemId}`);
        }
      });
    });

    this.zones.forEach((zone) => {
      zone.mobPool.forEach((entry) => {
        if (!this.mobs.has(entry.mobId)) {
          errors.push(`Zone ${zone.id} pool references missing mob ${entry.mobId}`);
        }
      });
      zone.connections.forEach((conn) => {
        if (!this.zones.has(conn.toZoneId)) {
          errors.push(`Zone ${zone.id} connects to missing zone ${conn.toZoneId}`);
        }
        if (
          conn.unlockCondition?.type === 'item' &&
          !this.items.has(conn.unlockCondition.requiredItemId)
        ) {
          errors.push(
            `Zone ${zone.id} unlock requires missing item ${conn.unlockCondition.requiredItemId}`,
          );
        }
      });
    });

    this.classes.forEach((cls) => {
      cls.startingSpells.forEach((spellId) => {
        if (!this.spells.has(spellId)) {
          errors.push(`Class ${cls.id} starts with missing spell ${spellId}`);
        }
      });
    });

    if (errors.length === 0) return;
    if (isDev) {
      throw new Error(`Cross-reference validation failed:\n${errors.join('\n')}`);
    }
    Logger.warn('Cross-reference validation warnings', { count: errors.length, errors });
  }

  getClass(id: CharacterClassId): ClassDefinition | undefined {
    return this.classes.get(id);
  }

  getAllClasses(): ClassDefinition[] {
    return [...this.classes.values()];
  }

  getMob(id: string): MobDefinition | undefined {
    return this.mobs.get(id);
  }

  getItem(id: string): ItemDefinition | undefined {
    return this.items.get(id);
  }

  getSpell(id: string): SpellDefinition | undefined {
    return this.spells.get(id);
  }

  getLootTable(id: string): LootTable | undefined {
    return this.lootTables.get(id);
  }

  getZone(id: string): ZoneDefinition | undefined {
    return this.zones.get(id);
  }

  getAllZones(): ZoneDefinition[] {
    return [...this.zones.values()];
  }

  getMobsForZone(zoneId: string): MobDefinition[] {
    const zone = this.zones.get(zoneId);
    if (!zone) return [];
    return zone.mobPool
      .map((entry) => this.mobs.get(entry.mobId))
      .filter((m): m is MobDefinition => m !== undefined);
  }

  getAllMobs(): MobDefinition[] {
    return [...this.mobs.values()];
  }

  getAllItems(): ItemDefinition[] {
    return [...this.items.values()];
  }

  getAllSpells(): SpellDefinition[] {
    return [...this.spells.values()];
  }
}
