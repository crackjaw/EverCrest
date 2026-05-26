import type Phaser from 'phaser';
import { ServiceBase } from '@/core/ServiceBase';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import type { GameState } from '@/core/GameState';
import { ASCENSION_LEVEL_THRESHOLD } from '@/data/constants/PrestigeConstants';
import {
  type AscensionResult,
  type PrestigeBonusEffects,
  type PrestigeBonusNode,
  type PrestigeState,
  type PrestigeTelemetry,
  type Result,
  emptyEffects,
  emptyPrestigeState,
  fail,
  ok,
  okVoid,
  titleForAscensionCount,
} from '@/data/types';
import { Logger } from '@/utils/Logger';
import type { CharacterSystem } from '@/systems/character/CharacterSystem';
import type { WorldSystem } from '@/systems/world/WorldSystem';
import type { AutomationSystem } from '@/systems/combat/AutomationSystem';
import { PRESTIGE_NODES, findNodeById, assertDag } from './PrestigeNodes';

export class PrestigeSystem extends ServiceBase {
  private cachedEffects: PrestigeBonusEffects | null = null;
  private effectsDirty = false;
  private thresholdReachedThisLife = false;
  private sessionHighestYield = 0;
  private sessionLastAscensionAt: number | null = null;

  constructor(
    eventBus: EventBus,
    private readonly gameState: GameState,
    private readonly characterSystem: CharacterSystem,
    private readonly worldSystem: WorldSystem,
    private readonly automationSystem: AutomationSystem,
    private readonly phaserGame: Phaser.Game,
    private readonly isInCombat: () => boolean,
  ) {
    super(eventBus);
    this.ensureState();
  }

  start(): void {
    if (import.meta.env.DEV) {
      try {
        assertDag();
      } catch (err) {
        Logger.error('prestige_dag_check_failed', { error: String(err) });
      }
    }
    this.subscribe(GameEvent.LEVEL_UP, ({ newLevel }) => this.onLevelUp(newLevel));
    this.subscribe(GameEvent.COMBAT_ENDED, () => this.onCombatEnded());
    Logger.info('prestige_system_started');
  }

  protected override onDispose(): void {
    this.cachedEffects = null;
  }

  // ───────────────────────── Public API ─────────────────────────

  getEffects(): PrestigeBonusEffects {
    if (this.cachedEffects == null) {
      this.cachedEffects = this.computeEffects();
    }
    return this.cachedEffects;
  }

  getTelemetry(): PrestigeTelemetry {
    const state = this.getState();
    return {
      ascensionCount: state.ascensionCount,
      lifetimeShardsEarned: state.lifetimeShardsEarned,
      purchasedNodeCount: state.purchasedNodeIds.length,
      highestSingleAscensionYield: this.sessionHighestYield,
      msSinceLastAscension:
        this.sessionLastAscensionAt == null ? null : Date.now() - this.sessionLastAscensionAt,
    };
  }

  getNodeDefinitions(): readonly PrestigeBonusNode[] {
    return PRESTIGE_NODES;
  }

  isAscensionAvailable(): boolean {
    return this.characterSystem.getCurrentLevel() >= ASCENSION_LEVEL_THRESHOLD;
  }

  getPlanarShards(): number {
    return this.getState().planarShards;
  }

  isNodeOwned(nodeId: string): boolean {
    return this.getState().purchasedNodeIds.includes(nodeId);
  }

  isNodeAffordable(nodeId: string): boolean {
    const node = findNodeById(nodeId);
    if (!node) return false;
    const state = this.getState();
    if (state.planarShards < node.baseCost) return false;
    for (const prereq of node.prerequisites) {
      if (!state.purchasedNodeIds.includes(prereq)) return false;
    }
    return true;
  }

  purchaseNode(nodeId: string): Result {
    Logger.debug('prestige_purchase_attempt', { nodeId });
    const node = findNodeById(nodeId);
    if (!node) return fail('invalid_target');

    const state = this.getState();
    if (state.purchasedNodeIds.includes(nodeId)) {
      Logger.debug('prestige_purchase_failed', { nodeId, reason: 'already_owned' });
      return fail('already_owned');
    }
    for (const prereq of node.prerequisites) {
      if (!state.purchasedNodeIds.includes(prereq)) {
        Logger.debug('prestige_purchase_failed', { nodeId, reason: 'prerequisite_unmet' });
        return fail('prerequisite_unmet');
      }
    }
    if (state.planarShards < node.baseCost) {
      Logger.debug('prestige_purchase_failed', { nodeId, reason: 'insufficient_shards' });
      return fail('insufficient_shards');
    }

    // Commit
    state.planarShards -= node.baseCost;
    state.purchasedNodeIds.push(nodeId);
    state.bonusTiers[node.category] = node.tier;

    Logger.debug('prestige_purchase_success', { nodeId, category: node.category, tier: node.tier });

    if (this.isInCombat()) {
      this.effectsDirty = true;
      Logger.debug('prestige_purchase_deferred', { nodeId });
    } else {
      this.invalidateEffects();
      this.applyEffectsToSystems();
    }

    this.eventBus.emit(GameEvent.PRESTIGE_BONUS_PURCHASED, {
      nodeId,
      category: node.category,
      tier: node.tier,
    });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  async ascend(): Promise<Result<AscensionResult>> {
    if (!this.isAscensionAvailable()) return fail('threshold_not_reached');

    const t0 = performance.now();
    const level = this.characterSystem.getCurrentLevel();
    const shardsAwarded = Math.floor(level / 10);

    const state = this.getState();
    const staged: Pick<
      PrestigeState,
      'ascensionCount' | 'planarShards' | 'lifetimeShardsEarned' | 'highestLevelReached'
    > = {
      ascensionCount: state.ascensionCount + 1,
      planarShards: state.planarShards + shardsAwarded,
      lifetimeShardsEarned: state.lifetimeShardsEarned + shardsAwarded,
      highestLevelReached: Math.max(state.highestLevelReached, level),
    };

    try {
      // Reset subsystems (each is atomic per-system)
      const classId = this.characterSystem.getCharacter().classId;
      const name = this.characterSystem.getCharacter().name;
      this.characterSystem.initNewCharacter(classId, name);
      this.worldSystem.resetToZone('surefall_glade');
      this.automationSystem.resetForAscension();

      // Commit prestige state atomically
      Object.assign(state, staged);
      this.thresholdReachedThisLife = false;
      this.invalidateEffects();
      this.applyEffectsToSystems();
    } catch (err) {
      Logger.error('ascend_failed', { error: String(err) });
      return fail('save_build_failed');
    }

    const title = titleForAscensionCount(staged.ascensionCount);
    this.sessionHighestYield = Math.max(this.sessionHighestYield, shardsAwarded);
    this.sessionLastAscensionAt = Date.now();

    this.eventBus.emit(GameEvent.PRESTIGE_ASCENDED, {
      ascensionCount: staged.ascensionCount,
      shardsAwarded,
      title,
    });

    // Save BEFORE cutscene (PRE-P-10)
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});

    // Scene transition to POP cutscene
    try {
      this.phaserGame.scene.start('PrestigeAscensionScene', { shardsAwarded });
    } catch (err) {
      Logger.warn('pop_scene_start_failed', { error: String(err) });
    }

    Logger.info('ascend_complete', {
      ascensionCount: staged.ascensionCount,
      shardsAwarded,
      durationMs: Math.round(performance.now() - t0),
    });

    return ok({ shardsAwarded, newAscensionCount: staged.ascensionCount, title });
  }

  // ───────────────────────── Internals ─────────────────────────

  private getState(): PrestigeState {
    return this.gameState.prestige;
  }

  private ensureState(): void {
    if (!this.gameState.prestige || typeof this.gameState.prestige.ascensionCount !== 'number') {
      this.gameState.prestige = emptyPrestigeState();
    }
  }

  private invalidateEffects(): void {
    this.cachedEffects = null;
  }

  private computeEffects(): PrestigeBonusEffects {
    const tiers = this.getState().bonusTiers;
    if (tiers == null) return emptyEffects();
    return {
      flatStatBonus: tiers.stat_bonus,
      xpMultiplier: 1 + 0.05 * tiers.xp_multiplier,
      apMultiplier: 1 + 0.05 * tiers.ap_multiplier,
      starterKitTier: tiers.starter_kit,
    };
  }

  private applyEffectsToSystems(): void {
    this.characterSystem.recalculateDerivedStats();
  }

  private onLevelUp(newLevel: number): void {
    const state = this.getState();
    if (newLevel > state.highestLevelReached) {
      state.highestLevelReached = newLevel;
    }
    if (newLevel >= ASCENSION_LEVEL_THRESHOLD && !this.thresholdReachedThisLife) {
      this.thresholdReachedThisLife = true;
      Logger.info('prestige_threshold_reached', { level: newLevel });
      this.eventBus.emit(GameEvent.PRESTIGE_THRESHOLD_REACHED, { level: newLevel });
    }
  }

  private onCombatEnded(): void {
    if (this.effectsDirty) {
      this.invalidateEffects();
      this.applyEffectsToSystems();
      this.effectsDirty = false;
      Logger.debug('prestige_effects_applied_post_combat');
    }
  }
}
