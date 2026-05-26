import type { DataManager } from '@/data/DataManager';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import { ServiceBase } from '@/core/ServiceBase';
import type { GameState } from '@/core/GameState';
import {
  type BuffInstance,
  type CharacterClassId,
  type CharacterState,
  type CharacterStat,
  type ClassDefinition,
  EquipmentSlot,
  type InventoryState,
  type ItemDefinition,
  type ItemInstance,
  type Result,
  type SpellDefinition,
  CONTAINER_COUNT,
  fail,
  ok,
  okVoid,
} from '@/data/types';
import { IdGenerator } from '@/utils/IdGenerator';
import { Logger } from '@/utils/Logger';
import { BuffStore } from './BuffStore';
import {
  computeAC,
  computeATK,
  computeDeathDebt,
  computeHPRegen,
  computeMaxHP,
  computeMaxMP,
  computeMPRegen,
  isEncumbered,
  MAX_LEVEL,
  STAT_HARDCAP,
  STAT_POINTS_PER_LEVEL,
  xpToNext,
} from './Formulas';
import { InventoryHelpers, isStackable, maxStackSize, stackCount } from '../inventory/InventoryHelpers';
import type { ItemLocation } from '../inventory/ItemLocation';
import type { PrestigeSystem } from '../prestige/PrestigeSystem';

export interface LevelUpResult {
  oldLevel: number;
  newLevel: number;
}

interface SkillUpRecord {
  skillId: string;
  oldValue: number;
  newValue: number;
}

const MEMORIZED_SLOT_COUNT = 9;

export class CharacterSystem extends ServiceBase {
  private buffs = new BuffStore();
  private pendingSkillUps: SkillUpRecord[] = [];
  private prestige: PrestigeSystem | null = null;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
  ) {
    super(eventBus);
  }

  setPrestigeSystem(prestige: PrestigeSystem): void {
    this.prestige = prestige;
  }

  getEffectiveStat(stat: CharacterStat): number {
    const base = this.getCharacter().baseStats[stat];
    const bonus = this.prestige?.getEffects().flatStatBonus ?? 0;
    return base + bonus;
  }

  // ─────────────────────────── Initialization ───────────────────────────

  initNewCharacter(classId: CharacterClassId, name: string): Result {
    const classDef = this.data.getClass(classId);
    if (!classDef) return fail('class_not_found');
    if (name.length < 3 || name.length > 16) return fail('invalid_name');

    const character: CharacterState = {
      name,
      classId,
      level: 1,
      experience: 0,
      experienceDebt: 0,
      baseStats: { ...classDef.baseStats },
      unallocatedStatPoints: 0,
      currentHP: 0,
      currentMP: 0,
      knownSpells: [...classDef.startingSpells],
      memorizedSpells: Array(MEMORIZED_SLOT_COUNT).fill(null),
      memorizedCooldowns: Array(MEMORIZED_SLOT_COUNT).fill(0),
      skills: Object.fromEntries(classDef.startingSkills.map((s) => [s, 1])),
      isDead: false,
    };
    // Pre-fill first slot with first known spell
    if (classDef.startingSpells.length > 0) {
      character.memorizedSpells[0] = classDef.startingSpells[0] ?? null;
    }
    this.state.character = character as unknown as Record<string, unknown>;

    const starterBag = this.data.getItem('small_leather_backpack');
    const containers: (ItemInstance | null)[] = Array(CONTAINER_COUNT).fill(null);
    const bagContents: (ItemInstance | null)[][] = Array.from({ length: CONTAINER_COUNT }, () => []);
    if (starterBag?.bagSlots !== undefined) {
      const bagInstance: ItemInstance = {
        instanceId: IdGenerator.newId(),
        definitionId: starterBag.id,
        acquiredAt: new Date().toISOString(),
      };
      containers[0] = bagInstance;
      bagContents[0] = Array(starterBag.bagSlots).fill(null);
    }
    const inventory: InventoryState = {
      equipment: {},
      containers,
      bagContents,
      copper: 0,
    };
    this.state.inventory = inventory as unknown as Record<string, unknown>;

    this.recalculateDerivedStats();
    character.currentHP = computeMaxHP(character, inventory, this.buffs.getActiveBuffs(), classDef, this.data);
    character.currentMP = computeMaxMP(character, inventory, this.buffs.getActiveBuffs(), classDef, this.data);

    Logger.info('New character initialized', { classId, name });
    return okVoid();
  }

  loadCharacter(character: CharacterState, inventory: InventoryState): void {
    this.state.character = character as unknown as Record<string, unknown>;
    this.state.inventory = inventory as unknown as Record<string, unknown>;
    this.buffs.clear();
    this.recalculateDerivedStats();
  }

  // ─────────────────────────── Stats ───────────────────────────

  getCharacter(): CharacterState {
    return this.state.character as unknown as CharacterState;
  }

  getInventory(): InventoryState {
    return this.state.inventory as unknown as InventoryState;
  }

  getMaxHP(): number {
    const c = this.getCharacter();
    const cls = this.data.getClass(c.classId);
    if (!cls) return 0;
    return computeMaxHP(c, this.getInventory(), this.buffs.getActiveBuffs(), cls, this.data);
  }

  getMaxMP(): number {
    const c = this.getCharacter();
    const cls = this.data.getClass(c.classId);
    if (!cls) return 0;
    return computeMaxMP(c, this.getInventory(), this.buffs.getActiveBuffs(), cls, this.data);
  }

  getAC(): number {
    return computeAC(this.getCharacter(), this.getInventory(), this.buffs.getActiveBuffs(), this.data);
  }

  getATK(): number {
    return computeATK(this.getCharacter(), this.getInventory(), this.buffs.getActiveBuffs(), this.data);
  }

  getCurrentHP(): number {
    return this.getCharacter().currentHP;
  }

  getCurrentMP(): number {
    return this.getCharacter().currentMP;
  }

  modifyHP(delta: number): void {
    const c = this.getCharacter();
    const max = this.getMaxHP();
    c.currentHP = Math.max(0, Math.min(max, c.currentHP + delta));
  }

  modifyMP(delta: number): void {
    const c = this.getCharacter();
    const max = this.getMaxMP();
    c.currentMP = Math.max(0, Math.min(max, c.currentMP + delta));
  }

  recalculateDerivedStats(): void {
    const c = this.getCharacter();
    const max = this.getMaxHP();
    const mmp = this.getMaxMP();
    c.currentHP = Math.min(c.currentHP, max);
    c.currentMP = Math.min(c.currentMP, mmp);
    this.eventBus.emit(GameEvent.STAT_CHANGED, { stat: 'derived' });
  }

  // ─────────────────────────── Leveling / XP ───────────────────────────

  addExperience(rawAmount: number): LevelUpResult | null {
    if (rawAmount <= 0) return null;
    const c = this.getCharacter();
    const xpMultiplier = this.prestige?.getEffects().xpMultiplier ?? 1;
    let amount = Math.floor(rawAmount * xpMultiplier);

    // Pay down debt first
    if (c.experienceDebt > 0) {
      const debtPaid = Math.min(c.experienceDebt, amount);
      c.experienceDebt -= debtPaid;
      amount -= debtPaid;
      this.eventBus.emit(GameEvent.XP_GAINED, { amount: debtPaid, source: 'debt_payment' });
      if (amount === 0) return null;
    }

    // At cap, discard remainder (Unit 7 prestige consumes it later)
    if (c.level >= MAX_LEVEL) {
      c.experience = 0;
      return null;
    }

    c.experience += amount;
    this.eventBus.emit(GameEvent.XP_GAINED, { amount, source: 'progression' });

    let result: LevelUpResult | null = null;
    while (c.level < MAX_LEVEL && c.experience >= xpToNext(c.level)) {
      c.experience -= xpToNext(c.level);
      const oldLevel = c.level;
      c.level += 1;
      this.applyLevelUp();
      Logger.info('Level up', { oldLevel, newLevel: c.level });
      this.eventBus.emit(GameEvent.LEVEL_UP, { oldLevel, newLevel: c.level });
      result = { oldLevel, newLevel: c.level };
    }
    if (c.level >= MAX_LEVEL) c.experience = 0;
    return result;
  }

  private applyLevelUp(): void {
    const c = this.getCharacter();
    c.unallocatedStatPoints += STAT_POINTS_PER_LEVEL;
    this.recalculateDerivedStats();
    // Full heal on level up (quality-of-life)
    c.currentHP = this.getMaxHP();
    c.currentMP = this.getMaxMP();
  }

  getCurrentLevel(): number {
    return this.getCharacter().level;
  }

  getExperienceToNextLevel(): number {
    return xpToNext(this.getCharacter().level);
  }

  // ─────────────────────────── Death ───────────────────────────

  applyDeathPenalty(killedByMobId?: string): number {
    const c = this.getCharacter();
    if (c.isDead) return 0;
    c.isDead = true;
    c.currentHP = 0;
    const debt = computeDeathDebt(c.level);
    c.experienceDebt += debt;
    c.lastDeath = {
      diedAt: new Date().toISOString(),
      zoneId: String((this.state.world as { activeZoneId?: string }).activeZoneId ?? 'unknown'),
      killedByMobId,
      debtAdded: debt,
    };
    Logger.warn('Player died', { killedByMobId, debt });
    this.eventBus.emit(GameEvent.COMBAT_PLAYER_DIED, killedByMobId ? { killedByMobId } : {});
    return debt;
  }

  respawn(): void {
    const c = this.getCharacter();
    c.isDead = false;
    c.currentHP = this.getMaxHP();
    c.currentMP = this.getMaxMP();
  }

  // ─────────────────────────── Stat allocation ───────────────────────────

  getUnallocatedStatPoints(): number {
    return this.getCharacter().unallocatedStatPoints;
  }

  allocateStatPoint(stat: CharacterStat): Result {
    return this.allocateStatPoints({ [stat]: 1 });
  }

  allocateStatPoints(allocations: Partial<Record<CharacterStat, number>>): Result {
    const c = this.getCharacter();
    const total = Object.values(allocations).reduce<number>((acc, n) => acc + (n ?? 0), 0);
    if (total <= 0) return fail('invalid_allocation');
    if (total > c.unallocatedStatPoints) return fail('no_points_available');

    for (const [stat, n] of Object.entries(allocations)) {
      if (!n) continue;
      if (n < 0) return fail('invalid_allocation');
      const key = stat as CharacterStat;
      if (c.baseStats[key] + n > STAT_HARDCAP) return fail('stat_hard_cap');
    }

    for (const [stat, n] of Object.entries(allocations)) {
      if (!n) continue;
      const key = stat as CharacterStat;
      c.baseStats[key] += n;
    }
    c.unallocatedStatPoints -= total;
    Logger.debug('Allocated stat points', { allocations });
    this.eventBus.emit(GameEvent.STAT_CHANGED, { stat: 'multiple' });
    this.recalculateDerivedStats();
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  // ─────────────────────────── Equipment ───────────────────────────

  equip(from: ItemLocation, targetSlot: EquipmentSlot): Result {
    const inv = this.getInventory();
    const item = InventoryHelpers.itemAt(inv, from);
    if (!item) return fail('item_not_found');

    const def = this.data.getItem(item.definitionId);
    if (!def) return fail('item_not_found');

    const c = this.getCharacter();
    const validation = this.validateEquip(def, targetSlot, c);
    if (validation !== null) return fail(validation);

    // 2H weapon special case: unequip secondary first
    const is2H = def.weaponType === '2h_blunt' || def.weaponType === '2h_slashing';
    if (is2H) {
      const secondary = inv.equipment[EquipmentSlot.SECONDARY];
      if (secondary) {
        const moved = this.moveItemToEmpty(secondary);
        if (!moved.ok) {
          Logger.debug('Equip blocked — cannot unequip secondary (inventory full)');
          return fail('inventory_full');
        }
        delete inv.equipment[EquipmentSlot.SECONDARY];
      }
    } else if (targetSlot === EquipmentSlot.SECONDARY) {
      const primary = inv.equipment[EquipmentSlot.PRIMARY];
      if (primary) {
        const primDef = this.data.getItem(primary.definitionId);
        const primIs2H = primDef?.weaponType === '2h_blunt' || primDef?.weaponType === '2h_slashing';
        if (primIs2H) {
          const moved = this.moveItemToEmpty(primary);
          if (!moved.ok) return fail('inventory_full');
          delete inv.equipment[EquipmentSlot.PRIMARY];
        }
      }
    }

    // Move existing item at target slot back to inventory
    const existing = inv.equipment[targetSlot];
    if (existing) {
      const moved = this.moveItemToEmpty(existing);
      if (!moved.ok) return fail('inventory_full');
    }

    // Place item, clear source
    InventoryHelpers.setAt(inv, from, null);
    inv.equipment[targetSlot] = item;

    this.recalculateDerivedStats();
    if (isEncumbered(c, inv, this.data)) {
      Logger.info('Character is encumbered after equip');
    }
    Logger.debug('Equipped item', { definitionId: def.id, slot: targetSlot });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  unequip(slot: EquipmentSlot): Result<ItemInstance | null> {
    const inv = this.getInventory();
    const item = inv.equipment[slot];
    if (!item) return ok(null);
    const moved = this.moveItemToEmpty(item);
    if (!moved.ok) return fail('inventory_full');
    delete inv.equipment[slot];
    this.recalculateDerivedStats();
    Logger.debug('Unequipped item', { definitionId: item.definitionId, slot });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return ok(item);
  }

  unequipBag(containerIndex: number): Result {
    const inv = this.getInventory();
    const bag = inv.containers[containerIndex];
    if (!bag) return fail('item_not_found');
    const def = this.data.getItem(bag.definitionId);
    if (!def?.bagSlots) return fail('not_a_bag');

    const contents = (inv.bagContents[containerIndex] ?? []).filter(
      (i): i is ItemInstance => i !== null,
    );

    // Count available top-level slots excluding the bag's own slot
    let availableSlots = 0;
    for (let i = 0; i < inv.containers.length; i++) {
      if (i === containerIndex) continue;
      if (inv.containers[i] === null) availableSlots++;
    }
    if (contents.length > availableSlots) return fail('overflow_no_room');

    // Spill contents into free top-level slots
    for (const item of contents) {
      for (let i = 0; i < inv.containers.length; i++) {
        if (i === containerIndex) continue;
        if (inv.containers[i] === null) {
          inv.containers[i] = item;
          break;
        }
      }
    }

    inv.containers[containerIndex] = null;
    inv.bagContents[containerIndex] = [];

    this.recalculateDerivedStats();
    Logger.debug('Unequipped bag', { definitionId: def.id, spilled: contents.length });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  addItemToInventory(definitionId: string): Result<ItemInstance> {
    const def = this.data.getItem(definitionId);
    if (!def) return fail('item_not_found');
    const inv = this.getInventory();

    // Stack into an existing matching slot if possible (consumables / quest items)
    if (isStackable(def)) {
      const existing = InventoryHelpers.findStackableSlot(inv, definitionId, maxStackSize(def));
      if (existing) {
        existing.quantity = stackCount(existing) + 1;
        this.eventBus.emit(GameEvent.ITEM_LOOTED, { itemId: definitionId, rarity: def.rarity });
        return ok(existing);
      }
    }

    const empty = InventoryHelpers.findFirstEmpty(inv);
    if (!empty) return fail('inventory_full');
    const instance: ItemInstance = {
      instanceId: IdGenerator.newId(),
      definitionId,
      acquiredAt: new Date().toISOString(),
    };
    if (isStackable(def)) instance.quantity = 1;
    // If this item is itself a bag, dropping it into a slot also sets bagContents
    if (def.bagSlots !== undefined && empty.kind === 'container') {
      inv.containers[empty.index] = instance;
      inv.bagContents[empty.index] = Array(def.bagSlots).fill(null);
    } else {
      InventoryHelpers.setAt(inv, empty, instance);
    }
    this.eventBus.emit(GameEvent.ITEM_LOOTED, { itemId: definitionId, rarity: def.rarity });
    return ok(instance);
  }

  private moveItemToEmpty(item: ItemInstance): Result {
    const inv = this.getInventory();
    const empty = InventoryHelpers.findFirstEmpty(inv);
    if (!empty) return fail('inventory_full');
    InventoryHelpers.setAt(inv, empty, item);
    return okVoid();
  }

  private validateEquip(
    def: ItemDefinition,
    slot: EquipmentSlot,
    c: CharacterState,
  ): null | Parameters<typeof fail>[0] {
    if (def.classRestrictions.length > 0 && !def.classRestrictions.includes(c.classId)) {
      return 'class_restricted';
    }
    if (c.level < def.levelRequirement) return 'level_too_low';
    if (def.slot !== slot && def.slot !== 'inventory') return 'slot_mismatch';

    const classDef = this.data.getClass(c.classId);
    if (def.itemType === 'armor' && def.armorType) {
      if (!classDef?.armorRestrictions.includes(def.armorType)) {
        return 'armor_type_restricted';
      }
    }
    if (def.itemType === 'weapon' && def.weaponType) {
      if (!classDef?.weaponRestrictions.includes(def.weaponType)) {
        return 'weapon_type_restricted';
      }
    }
    return null;
  }

  // ─────────────────────────── Spells ───────────────────────────

  memorizeSpell(spellId: string, slotIndex: number): Result {
    if (slotIndex < 0 || slotIndex >= MEMORIZED_SLOT_COUNT) return fail('invalid_slot');
    const c = this.getCharacter();
    if (!c.knownSpells.includes(spellId)) return fail('spell_unknown');
    const spell = this.data.getSpell(spellId);
    if (!spell) return fail('spell_unknown');
    if (!spell.classRestrictions.includes(c.classId)) return fail('class_restricted');
    if (c.level < spell.levelRequired) return fail('level_too_low');

    c.memorizedSpells[slotIndex] = spellId;
    c.memorizedCooldowns[slotIndex] = 0;
    Logger.debug('Memorized spell', { spellId, slotIndex });
    return okVoid();
  }

  unmemorizeSpell(slotIndex: number): Result {
    if (slotIndex < 0 || slotIndex >= MEMORIZED_SLOT_COUNT) return fail('invalid_slot');
    const c = this.getCharacter();
    c.memorizedSpells[slotIndex] = null;
    c.memorizedCooldowns[slotIndex] = 0;
    return okVoid();
  }

  getMemorizedSpell(slotIndex: number): SpellDefinition | null {
    if (slotIndex < 0 || slotIndex >= MEMORIZED_SLOT_COUNT) return null;
    const c = this.getCharacter();
    const spellId = c.memorizedSpells[slotIndex];
    if (!spellId) return null;
    return this.data.getSpell(spellId) ?? null;
  }

  // ─────────────────────────── Skills (CHAR-11) ───────────────────────────

  practiceSkill(skillId: string): boolean {
    const c = this.getCharacter();
    const current = c.skills[skillId] ?? 0;
    const cap = this.data.getSkillCap(c.classId, skillId, c.level);
    if (cap === 0) return false;
    if (current >= cap) return false;
    const upChance = Math.max(0.02, 0.5 - (current / cap) * 0.48);
    if (Math.random() < upChance) {
      const newValue = current + 1;
      c.skills[skillId] = newValue;
      this.pendingSkillUps.push({ skillId, oldValue: current, newValue });
      return true;
    }
    return false;
  }

  getSkillValue(skillId: string): number {
    return this.getCharacter().skills[skillId] ?? 0;
  }

  // ─────────────────────────── Buffs (Unit 4 hook) ───────────────────────────

  addBuff(buff: BuffInstance): void {
    this.buffs.addBuff(buff);
    this.recalculateDerivedStats();
    this.eventBus.emit(GameEvent.BUFF_APPLIED, {
      buffId: buff.instanceId,
      targetId: this.getCharacter().name,
      durationMs: buff.expiresAt - buff.appliedAt,
    });
  }

  removeBuff(instanceId: string): boolean {
    const removed = this.buffs.removeBuff(instanceId);
    if (removed) {
      this.recalculateDerivedStats();
      this.eventBus.emit(GameEvent.BUFF_EXPIRED, {
        buffId: instanceId,
        targetId: this.getCharacter().name,
      });
    }
    return removed;
  }

  getActiveBuffs(): readonly BuffInstance[] {
    return this.buffs.getActiveBuffs();
  }

  // ─────────────────────────── Tick / event flushing ───────────────────────────

  tick(_deltaMs: number): void {
    const c = this.getCharacter();
    if (c.isDead) return;
    const cls = this.data.getClass(c.classId) as ClassDefinition | undefined;
    if (!cls) return;

    // Per classic-EQ convention, out-of-combat regen tanks HP/MP back up, but
    // in-combat regen is suppressed so damage actually accumulates on screen.
    const inCombat = (this.state.combat as { inCombat?: boolean }).inCombat ?? false;
    if (!inCombat) {
      const maxHP = this.getMaxHP();
      const maxMP = this.getMaxMP();
      const hpBefore = c.currentHP;
      const mpBefore = c.currentMP;
      this.modifyHP(computeHPRegen(maxHP));
      this.modifyMP(computeMPRegen(maxMP, cls));
      if (c.currentHP !== hpBefore || c.currentMP !== mpBefore) {
        this.eventBus.emit(GameEvent.STAT_CHANGED, { stat: 'regen' });
      }
    }

    // Expire buffs
    const now = Date.now();
    const expired = this.buffs.expireDueBuffs(now);
    for (const buff of expired) {
      this.eventBus.emit(GameEvent.BUFF_EXPIRED, {
        buffId: buff.instanceId,
        targetId: c.name,
      });
    }
    if (expired.length > 0) this.recalculateDerivedStats();
  }

  /**
   * Called by Unit 4's CombatEngine at the end of each combat tick to emit
   * batched skill-up events (Pattern CH-06).
   */
  flushPendingEvents(): void {
    if (this.pendingSkillUps.length === 0) return;
    this.eventBus.emit(GameEvent.SKILL_UPS, { upgrades: this.pendingSkillUps });
    this.pendingSkillUps = [];
  }
}
