import type { CharacterSystem } from '@/systems/character/CharacterSystem';
import type { DataManager } from '@/data/DataManager';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import { ServiceBase } from '@/core/ServiceBase';
import type { GameState } from '@/core/GameState';
import type { WorldSystem } from '@/systems/world/WorldSystem';
import {
  type BuffInstance,
  type CombatState,
  type DamageType,
  type ItemDefinition,
  type Result,
  type SpellDefinition,
  EquipmentSlot,
  SpellEffectType,
  emptyCombatState,
  fail,
  okVoid,
} from '@/data/types';
import { IdGenerator } from '@/utils/IdGenerator';
import { Logger } from '@/utils/Logger';
import {
  ATTACK_LOOP_TICK_MS,
  MOB_DEFAULT_DELAY_MS,
  UNARMED_DELAY_MS,
  calculateHeal,
  calculateMeleeDamage,
  calculateMobHitChance,
  calculatePlayerHitChance,
  calculateSpellDamage,
} from './Formulas';
import { CombatTelemetry, type CombatTelemetryEntry } from './CombatTelemetry';
import type { AutomationSystem } from './AutomationSystem';

interface PartialTelemetryEntry {
  mobDefId: string;
  startedAt: number;
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  hitsMissed: number;
  spellsCast: number;
}

export class CombatEngine extends ServiceBase {
  private intervalHandle: number | null = null;
  private paused = false;
  private automation: AutomationSystem | null = null;
  private mobLastSwingAt = new Map<string, number>();
  private currentTelemetry: PartialTelemetryEntry | null = null;
  private readonly telemetry = new CombatTelemetry();

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
    private readonly characterSystem: CharacterSystem,
    private readonly worldSystem: WorldSystem,
    private readonly random: () => number = Math.random,
  ) {
    super(eventBus);
    this.ensureCombatState();

    // Subscriptions
    this.subscribe(GameEvent.MOB_ENGAGED_PLAYER, ({ mobInstanceId }) => {
      if (this.isInCombat()) return;
      this.startCombat(mobInstanceId);
    });
    this.subscribe(GameEvent.ZONE_CHANGED, () => {
      if (this.isInCombat()) this.endCombat('fled');
      this.hardReset();
    });
    this.subscribe(GameEvent.COMBAT_MOB_DIED, ({ mobInstanceId }) => {
      const cs = this.getCombat();
      if (cs.targetMobInstanceId === mobInstanceId) {
        this.endCombat('killed');
      }
    });
  }

  // ─────────────────────────── Lifecycle ───────────────────────────

  startTick(): void {
    if (this.intervalHandle !== null) return;
    this.intervalHandle = window.setInterval(() => {
      try {
        this.combatTick();
      } catch (err) {
        Logger.error('Combat tick error', { error: String(err) });
      }
    }, ATTACK_LOOP_TICK_MS);
  }

  stopTick(): void {
    if (this.intervalHandle !== null) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  /** Test-only synchronous tick invoker. Production code uses the interval started by startTick. */
  tick(): void {
    this.combatTick();
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  isPaused(): boolean {
    return this.paused;
  }

  isInCombat(): boolean {
    return this.getCombat().inCombat;
  }

  setAutomation(automation: AutomationSystem): void {
    this.automation = automation;
  }

  protected override onDispose(): void {
    this.stopTick();
  }

  // ─────────────────────────── Targeting ───────────────────────────

  /**
   * MMO-style tab targeting. Cycles to the next (direction=+1) or previous (-1)
   * mob in the active zone, skipping dead ones. If not currently in combat,
   * starts combat with the new target.
   */
  cycleTarget(direction: 1 | -1 = 1): void {
    const mobs = this.worldSystem.getActiveMobs().filter((m) => m.currentHP > 0);
    if (mobs.length === 0) return;

    const cs = this.getCombat();
    const currentId = cs.targetMobInstanceId;
    const currentIdx = currentId ? mobs.findIndex((m) => m.id === currentId) : -1;
    // Wrap modular arithmetic
    const nextIdx = ((currentIdx + direction) % mobs.length + mobs.length) % mobs.length;
    const nextMob = mobs[nextIdx];
    if (!nextMob) return;

    if (!cs.inCombat) {
      this.startCombat(nextMob.id);
    } else if (cs.targetMobInstanceId !== nextMob.id) {
      // Switch target mid-combat: detach prior mob, attach new one
      if (cs.targetMobInstanceId) {
        const prior = this.worldSystem.getMobInstance(cs.targetMobInstanceId);
        if (prior) prior.inCombatWith = null;
      }
      cs.targetMobInstanceId = nextMob.id;
      nextMob.inCombatWith = 'player';
      cs.activeCast = null; // cancel any cast targeting the previous mob
      this.eventBus.emit(GameEvent.TARGET_CHANGED, { mobInstanceId: nextMob.id });
      Logger.debug('Target switched', { newTargetId: nextMob.id, mobDefId: nextMob.mobDefId });
    }
  }

  /** Direct target setter for click-to-target. Engages if not in combat. */
  setTarget(mobInstanceId: string): void {
    const cs = this.getCombat();
    const mob = this.worldSystem.getMobInstance(mobInstanceId);
    if (!mob) return;
    if (this.characterSystem.getCharacter().isDead) return;
    if (!cs.inCombat) {
      this.startCombat(mobInstanceId);
      return;
    }
    if (cs.targetMobInstanceId === mobInstanceId) return;
    if (cs.targetMobInstanceId) {
      const prior = this.worldSystem.getMobInstance(cs.targetMobInstanceId);
      if (prior) prior.inCombatWith = null;
    }
    cs.targetMobInstanceId = mobInstanceId;
    mob.inCombatWith = 'player';
    cs.activeCast = null;
    this.eventBus.emit(GameEvent.TARGET_CHANGED, { mobInstanceId });
    Logger.debug('Target set', { mobInstanceId, mobDefId: mob.mobDefId });
  }

  clearTarget(): void {
    const cs = this.getCombat();
    if (!cs.targetMobInstanceId) return;
    if (cs.inCombat) {
      this.endCombat('fled');
    } else {
      cs.targetMobInstanceId = null;
      this.eventBus.emit(GameEvent.TARGET_CHANGED, { mobInstanceId: null });
    }
  }

  // ─────────────────────────── Combat control ───────────────────────────

  startCombat(mobInstanceId: string): void {
    const cs = this.getCombat();
    if (cs.inCombat) return;
    const mob = this.worldSystem.getMobInstance(mobInstanceId);
    if (!mob) return;
    if (this.characterSystem.getCharacter().isDead) return;

    cs.inCombat = true;
    cs.targetMobInstanceId = mobInstanceId;
    cs.combatStartedAt = Date.now();
    cs.nextSwingAt = Date.now() + this.getWeaponDelayMs();
    cs.activeCast = null;
    mob.inCombatWith = 'player';
    this.eventBus.emit(GameEvent.TARGET_CHANGED, { mobInstanceId });

    this.currentTelemetry = {
      mobDefId: mob.mobDefId,
      startedAt: cs.combatStartedAt,
      damageDealt: 0,
      damageTaken: 0,
      hitsLanded: 0,
      hitsMissed: 0,
      spellsCast: 0,
    };

    Logger.debug('Combat started', { mobInstanceId, mobDefId: mob.mobDefId });
    this.eventBus.emit(GameEvent.COMBAT_STARTED, { mobInstanceId });
  }

  endCombat(reason: 'killed' | 'fled' | 'player_died'): void {
    const cs = this.getCombat();
    const wasInCombat = cs.inCombat;
    const targetId = cs.targetMobInstanceId;
    cs.inCombat = false;
    cs.targetMobInstanceId = null;
    cs.nextSwingAt = 0;
    cs.activeCast = null;

    if (targetId) {
      const mob = this.worldSystem.getMobInstance(targetId);
      if (mob) mob.inCombatWith = null;
    }
    this.eventBus.emit(GameEvent.TARGET_CHANGED, { mobInstanceId: null });

    // Push telemetry entry
    if (wasInCombat && this.currentTelemetry) {
      const startedAt = this.currentTelemetry.startedAt;
      const endedAt = Date.now();
      const entry: CombatTelemetryEntry = {
        ...this.currentTelemetry,
        endedAt,
        durationMs: endedAt - startedAt,
        endReason: reason,
      };
      this.telemetry.push(entry);
      this.currentTelemetry = null;
    }

    cs.combatStartedAt = null;
    Logger.debug('Combat ended', { reason });
    this.eventBus.emit(GameEvent.COMBAT_ENDED, { reason });

    if (reason === 'player_died') {
      this.eventBus.emit(GameEvent.SHOW_DEATH_MODAL, {
        debtAdded: this.characterSystem.getCharacter().lastDeath?.debtAdded ?? 0,
      });
      this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    }

    this.characterSystem.flushPendingEvents();
  }

  castSpell(slotIndex: number): Result {
    const spell = this.characterSystem.getMemorizedSpell(slotIndex);
    if (!spell) return fail('invalid_slot');
    const character = this.characterSystem.getCharacter();
    if (character.currentMP < spell.manaCost) return fail('invalid_target');
    const cs = this.getCombat();
    if (cs.activeCast) return fail('invalid_target');
    if (Date.now() < (character.memorizedCooldowns[slotIndex] ?? 0)) return fail('invalid_target');

    this.characterSystem.modifyMP(-spell.manaCost);
    cs.activeCast = {
      spellId: spell.id,
      slotIndex,
      startedAt: Date.now(),
      completesAt: Date.now() + spell.castTimeMs,
    };
    this.eventBus.emit(GameEvent.SPELL_CAST_STARTED, {
      spellId: spell.id,
      slotIndex,
      castTimeMs: spell.castTimeMs,
    });
    return okVoid();
  }

  getRecentCombats(): readonly CombatTelemetryEntry[] {
    return this.telemetry.getRecent();
  }

  // ─────────────────────────── Automation integration ───────────────────────────

  autoPullIfPossible(): void {
    if (this.isInCombat()) return;
    const mobs = this.worldSystem.getActiveMobs();
    if (mobs.length === 0) return;
    this.startCombat(mobs[0]!.id);
  }

  tryAutoCastBestDamageSpell(): boolean {
    const cs = this.getCombat();
    if (cs.activeCast) return false;
    const character = this.characterSystem.getCharacter();
    for (let slot = 0; slot < character.memorizedSpells.length; slot++) {
      const spell = this.characterSystem.getMemorizedSpell(slot);
      if (!spell) continue;
      if (spell.effectType !== SpellEffectType.DAMAGE) continue;
      if (character.currentMP < spell.manaCost) continue;
      if (Date.now() < (character.memorizedCooldowns[slot] ?? 0)) continue;
      const result = this.castSpell(slot);
      if (result.ok) return true;
    }
    return false;
  }

  // ─────────────────────────── Tick orchestration ───────────────────────────

  private combatTick(): void {
    if (this.paused) return;
    const cs = this.getCombat();
    const now = Date.now();

    if (!cs.inCombat) {
      // Automation can engage targets while idle
      try {
        this.automation?.runAutomationTick({ inCombat: false, currentTargetId: null });
      } catch (err) {
        Logger.error('Automation tick (idle) failed', { error: String(err) });
      }
      return;
    }

    // 1. Spell cast completion
    try {
      if (cs.activeCast && cs.activeCast.completesAt <= now) {
        this.completeSpellCast();
      }
    } catch (err) {
      Logger.error('Spell cast resolution failed', { error: String(err) });
    }

    // 2. Automation action
    try {
      this.automation?.runAutomationTick({
        inCombat: cs.inCombat,
        currentTargetId: cs.targetMobInstanceId,
      });
    } catch (err) {
      Logger.error('Automation tick failed', { error: String(err) });
    }

    // 3. Player swing
    try {
      if (!cs.activeCast && now >= cs.nextSwingAt) {
        this.resolveMeleeSwing();
        cs.nextSwingAt = Date.now() + this.getWeaponDelayMs();
      }
    } catch (err) {
      Logger.error('Player swing failed', { error: String(err) });
    }

    // 4. Mob attack
    try {
      this.resolveMobAttacksIfDue();
    } catch (err) {
      Logger.error('Mob attack failed', { error: String(err) });
    }
  }

  // ─────────────────────────── Internal resolvers ───────────────────────────

  private resolveMeleeSwing(): void {
    const cs = this.getCombat();
    if (!cs.targetMobInstanceId) return;
    const target = this.worldSystem.getMobInstance(cs.targetMobInstanceId);
    if (!target) return;

    const mobDef = this.data.getMob(target.mobDefId);
    if (!mobDef) return;

    const weaponItem = this.characterSystem.getInventory().equipment[EquipmentSlot.PRIMARY];
    const weaponDef: ItemDefinition | null = weaponItem
      ? (this.data.getItem(weaponItem.definitionId) ?? null)
      : null;
    const skillId = weaponDef?.weaponType ?? '1h_blunt';
    const skill = this.characterSystem.getSkillValue(skillId);
    const character = this.characterSystem.getCharacter();
    const str = character.baseStats.str;

    const hitChance = calculatePlayerHitChance(skill, mobDef.armorClass);
    const roll = this.random();

    if (roll < hitChance) {
      const damage = calculateMeleeDamage(weaponDef, str, skill, this.random);
      this.worldSystem.updateMobHP(target.id, -damage);
      this.eventBus.emit(GameEvent.COMBAT_HIT, {
        attackerId: 'player',
        targetId: target.id,
        damage,
      });
      this.eventBus.emit(GameEvent.DAMAGE_DEALT, {
        attackerId: 'player',
        targetId: target.id,
        damage,
        damageType: 'physical',
        source: 'melee',
      });
      if (this.currentTelemetry) {
        this.currentTelemetry.hitsLanded += 1;
        this.currentTelemetry.damageDealt += damage;
      }
      this.characterSystem.practiceSkill(skillId);
    } else {
      this.eventBus.emit(GameEvent.COMBAT_MISS, { attackerId: 'player', targetId: target.id });
      if (this.currentTelemetry) this.currentTelemetry.hitsMissed += 1;
    }
  }

  private completeSpellCast(): void {
    const cs = this.getCombat();
    if (!cs.activeCast) return;
    const { spellId, slotIndex } = cs.activeCast;
    cs.activeCast = null;

    const spell = this.data.getSpell(spellId);
    if (!spell) return;

    const character = this.characterSystem.getCharacter();
    if (spell.cooldownMs > 0) {
      character.memorizedCooldowns[slotIndex] = Date.now() + spell.cooldownMs;
    }

    this.resolveSpellEffect(spell);
    this.eventBus.emit(GameEvent.SPELL_CAST_COMPLETED, { spellId, slotIndex });
    this.eventBus.emit(GameEvent.COMBAT_SPELL, {
      casterId: 'player',
      spellId,
      ...(cs.targetMobInstanceId ? { targetId: cs.targetMobInstanceId } : {}),
    });
    if (this.currentTelemetry) this.currentTelemetry.spellsCast += 1;
  }

  private resolveSpellEffect(spell: SpellDefinition): void {
    const cs = this.getCombat();
    const character = this.characterSystem.getCharacter();
    const classDef = this.data.getClass(character.classId);
    const primaryStat = classDef ? character.baseStats[classDef.primaryStat] : 0;

    switch (spell.effectType) {
      case SpellEffectType.DAMAGE: {
        if (!cs.targetMobInstanceId) return;
        const damage = calculateSpellDamage(spell, primaryStat, character.level, this.random);
        this.worldSystem.updateMobHP(cs.targetMobInstanceId, -damage);
        const damageType: DamageType = spell.damageType ?? 'magic';
        this.eventBus.emit(GameEvent.COMBAT_HIT, {
          attackerId: 'player',
          targetId: cs.targetMobInstanceId,
          damage,
        });
        this.eventBus.emit(GameEvent.DAMAGE_DEALT, {
          attackerId: 'player',
          targetId: cs.targetMobInstanceId,
          damage,
          damageType,
          source: 'spell',
        });
        if (this.currentTelemetry) {
          this.currentTelemetry.hitsLanded += 1;
          this.currentTelemetry.damageDealt += damage;
        }
        return;
      }
      case SpellEffectType.HEAL: {
        const heal = calculateHeal(spell, primaryStat, this.random);
        this.characterSystem.modifyHP(heal);
        return;
      }
      case SpellEffectType.BUFF: {
        // Refresh policy (COMBAT-07)
        const existing = this.characterSystem
          .getActiveBuffs()
          .find((b) => b.spellId === spell.id);
        if (existing) this.characterSystem.removeBuff(existing.instanceId);
        const buff: BuffInstance = {
          instanceId: IdGenerator.newId(),
          spellId: spell.id,
          appliedAt: Date.now(),
          expiresAt: Date.now() + (spell.buffDuration ?? 600_000),
          effects: spell.buffEffects ?? [],
        };
        this.characterSystem.addBuff(buff);
        return;
      }
      case SpellEffectType.DEBUFF:
        // Mob debuffs stubbed for v1.0
        return;
      case SpellEffectType.SUMMON:
        Logger.info('Pet summon (stub)', { petType: spell.petType });
        return;
    }
  }

  private resolveMobAttacksIfDue(): void {
    const cs = this.getCombat();
    if (!cs.targetMobInstanceId) return;
    const target = this.worldSystem.getMobInstance(cs.targetMobInstanceId);
    if (!target) return;
    const mobDef = this.data.getMob(target.mobDefId);
    if (!mobDef) return;

    const last = this.mobLastSwingAt.get(target.id) ?? cs.combatStartedAt ?? Date.now();
    if (Date.now() < last + MOB_DEFAULT_DELAY_MS) return;
    this.mobLastSwingAt.set(target.id, Date.now());

    const playerAC = this.characterSystem.getAC();
    const hitChance = calculateMobHitChance(mobDef.level, playerAC);

    if (this.random() < hitChance) {
      const span = mobDef.damageRange.max - mobDef.damageRange.min + 1;
      const damage = mobDef.damageRange.min + Math.floor(this.random() * span);
      this.characterSystem.modifyHP(-damage);
      this.eventBus.emit(GameEvent.COMBAT_HIT, {
        attackerId: target.id,
        targetId: 'player',
        damage,
      });
      this.eventBus.emit(GameEvent.DAMAGE_DEALT, {
        attackerId: target.id,
        targetId: 'player',
        damage,
        damageType: 'physical',
        source: 'melee',
      });
      if (this.currentTelemetry) this.currentTelemetry.damageTaken += damage;

      // Proc abilities
      for (const proc of mobDef.procAbilities) {
        if (this.random() < proc.chance && proc.damageBonus) {
          const bonusSpan = proc.damageBonus.max - proc.damageBonus.min + 1;
          const bonus = proc.damageBonus.min + Math.floor(this.random() * bonusSpan);
          if (bonus > 0) {
            this.characterSystem.modifyHP(-bonus);
            this.eventBus.emit(GameEvent.COMBAT_HIT, {
              attackerId: target.id,
              targetId: 'player',
              damage: bonus,
            });
            this.eventBus.emit(GameEvent.DAMAGE_DEALT, {
              attackerId: target.id,
              targetId: 'player',
              damage: bonus,
              damageType: 'physical',
              source: 'proc',
            });
            if (this.currentTelemetry) this.currentTelemetry.damageTaken += bonus;
          }
        }
      }

      // Death check
      if (this.characterSystem.getCurrentHP() === 0) {
        this.characterSystem.applyDeathPenalty(target.mobDefId);
        this.endCombat('player_died');
      }
    } else {
      this.eventBus.emit(GameEvent.COMBAT_MISS, {
        attackerId: target.id,
        targetId: 'player',
      });
    }
  }

  // ─────────────────────────── Helpers ───────────────────────────

  private getWeaponDelayMs(): number {
    const primary = this.characterSystem.getInventory().equipment[EquipmentSlot.PRIMARY];
    if (!primary) return UNARMED_DELAY_MS;
    const def = this.data.getItem(primary.definitionId);
    return def?.damage?.delayMs ?? UNARMED_DELAY_MS;
  }

  private hardReset(): void {
    const cs = this.getCombat();
    cs.inCombat = false;
    cs.targetMobInstanceId = null;
    cs.activeCast = null;
    cs.nextSwingAt = 0;
    cs.combatStartedAt = null;
    this.mobLastSwingAt.clear();
    this.currentTelemetry = null;
  }

  private getCombat(): CombatState {
    return this.state.combat as unknown as CombatState;
  }

  private ensureCombatState(): void {
    const current = this.state.combat as unknown as Partial<CombatState>;
    if (!current || typeof current.inCombat === 'undefined') {
      this.state.combat = emptyCombatState() as unknown as Record<string, unknown>;
    }
  }
}

