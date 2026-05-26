import type { CharacterSystem } from '@/systems/character/CharacterSystem';
import type { DataManager } from '@/data/DataManager';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import { ServiceBase } from '@/core/ServiceBase';
import type { GameState } from '@/core/GameState';
import {
  type AutomationAbilityIdValue,
  type AutomationState,
  AutomationAbilityIds,
  emptyAutomationState,
  fail,
  okVoid,
  type Result,
} from '@/data/types';
import { Logger } from '@/utils/Logger';
import { apFromXP } from './Formulas';
import type { CombatEngine } from './CombatEngine';
import type { PrestigeSystem } from '@/systems/prestige/PrestigeSystem';

export interface AutomationContext {
  inCombat: boolean;
  currentTargetId: string | null;
}

export class AutomationSystem extends ServiceBase {
  private combat: CombatEngine | null = null;
  private prestige: PrestigeSystem | null = null;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
    private readonly characterSystem: CharacterSystem,
  ) {
    super(eventBus);
    this.ensureAutomationState();
    this.subscribe(GameEvent.XP_GAINED, ({ amount, source }) => {
      if (source !== 'progression') return;
      const apEarned = apFromXP(amount);
      if (apEarned > 0) this.earnAP(apEarned);
    });
    this.subscribe(GameEvent.COMBAT_MOB_DIED, () => {
      this.getAutomation().totalKills += 1;
    });
  }

  setCombatEngine(engine: CombatEngine): void {
    this.combat = engine;
  }

  setPrestigeSystem(prestige: PrestigeSystem): void {
    this.prestige = prestige;
  }

  resetForAscension(): void {
    this.state.automation = emptyAutomationState() as unknown as Record<string, unknown>;
  }

  // ─────────────────────────── Public API ───────────────────────────

  getApBalance(): number {
    return this.getAutomation().apBalance;
  }

  getUnlockedAbilities(): readonly AutomationAbilityIdValue[] {
    return [...this.getAutomation().unlockedAbilities];
  }

  isAbilityUnlocked(abilityId: AutomationAbilityIdValue): boolean {
    return this.getAutomation().unlockedAbilities.includes(abilityId);
  }

  isCampScriptActive(): boolean {
    return this.getAutomation().campScriptActive;
  }

  purchaseAbility(abilityId: AutomationAbilityIdValue): Result {
    const automation = this.getAutomation();
    if (automation.unlockedAbilities.includes(abilityId)) {
      return fail('invalid_target');
    }
    const def = this.data.getAutomationAbility(abilityId);
    if (!def) return fail('invalid_target');

    if (this.characterSystem.getCurrentLevel() < def.levelRequirement) {
      return fail('level_too_low');
    }
    for (const prereq of def.prerequisites) {
      if (!automation.unlockedAbilities.includes(prereq)) {
        return fail('invalid_target');
      }
    }
    if (automation.apBalance < def.apCost) {
      return fail('no_points_available');
    }

    automation.apBalance -= def.apCost;
    automation.unlockedAbilities.push(abilityId);
    Logger.info('Automation ability purchased', { abilityId, remainingAP: automation.apBalance });
    this.eventBus.emit(GameEvent.AUTOMATION_ABILITY_PURCHASED, { abilityId });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  toggleCampScript(): Result {
    const automation = this.getAutomation();
    if (!automation.unlockedAbilities.includes(AutomationAbilityIds.CAMP_SCRIPT)) {
      return fail('invalid_target');
    }
    automation.campScriptActive = !automation.campScriptActive;
    Logger.info('Camp script toggled', { active: automation.campScriptActive });
    this.eventBus.emit(GameEvent.CAMP_SCRIPT_TOGGLED, { active: automation.campScriptActive });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  /**
   * Called by CombatEngine each tick when campScriptActive.
   * Picks an action: auto-cast a damage spell or trigger auto-pull when idle.
   */
  runAutomationTick(ctx: AutomationContext): void {
    const automation = this.getAutomation();
    if (!automation.campScriptActive) return;
    if (!this.combat) return;

    let actionsTaken = 0;

    if (!ctx.inCombat) {
      // Auto-Pull: engage next available mob
      if (automation.unlockedAbilities.includes(AutomationAbilityIds.AUTO_PULL)) {
        // The combat engine has a hook to start combat against a target — but this requires
        // access to WorldSystem.getActiveMobs(). We delegate to CombatEngine which can find a target.
        this.combat.autoPullIfPossible();
        actionsTaken += 1;
      }
    } else {
      // Auto-Attack: try to cast a damage spell if available; melee swings happen automatically
      if (automation.unlockedAbilities.includes(AutomationAbilityIds.AUTO_ATTACK)) {
        const cast = this.combat.tryAutoCastBestDamageSpell();
        if (cast) actionsTaken += 1;
      }
    }

    if (actionsTaken > 0) {
      this.eventBus.emit(GameEvent.AUTOMATION_TICK, { actionsTaken });
    }
  }

  // ─────────────────────────── Internal ───────────────────────────

  private earnAP(amount: number): void {
    const multiplier = this.prestige?.getEffects().apMultiplier ?? 1;
    const adjusted = Math.floor(amount * multiplier);
    this.getAutomation().apBalance += adjusted;
    this.eventBus.emit(GameEvent.AP_GAINED, { amount: adjusted });
  }

  private getAutomation(): AutomationState {
    return this.state.automation as unknown as AutomationState;
  }

  private ensureAutomationState(): void {
    const current = this.state.automation as unknown as Partial<AutomationState>;
    if (!current || typeof current.apBalance === 'undefined') {
      this.state.automation = emptyAutomationState() as unknown as Record<string, unknown>;
    }
  }
}
