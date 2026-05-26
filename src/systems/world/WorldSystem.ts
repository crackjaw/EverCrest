import type { CharacterSystem } from '@/systems/character/CharacterSystem';
import type { DataManager } from '@/data/DataManager';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import { ServiceBase } from '@/core/ServiceBase';
import type { GameState } from '@/core/GameState';
import {
  type CorpseInstance,
  type CorpseItem,
  type LootDrop,
  type MobInstance,
  type Result,
  type RespawnTimer,
  type SerializedWorldState,
  type WorldState,
  type ZoneDefinition,
  AGGRO_CHANCE_PER_TICK,
  AGGRO_TICK_INTERVAL_MS,
  CORPSE_DESPAWN_MS,
  WORLD_TICK_INTERVAL_MS,
  emptyWorldState,
  fail,
  okVoid,
} from '@/data/types';
import { IdGenerator } from '@/utils/IdGenerator';
import { Logger } from '@/utils/Logger';
import { calculateXPReward } from '@/systems/combat/Formulas';

interface CombatEngineRef {
  isInCombat(): boolean;
}

export class WorldSystem extends ServiceBase {
  private intervalHandle: number | null = null;
  private combatEngineRef: CombatEngineRef | null = null;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly data: DataManager,
    private readonly characterSystem: CharacterSystem,
    private readonly random: () => number = Math.random,
  ) {
    super(eventBus);
    this.ensureWorldState();
  }

  // ─────────────────────────── Lifecycle ───────────────────────────

  startTick(): void {
    if (this.intervalHandle !== null) return;
    this.intervalHandle = window.setInterval(() => {
      try {
        this.tick();
      } catch (err) {
        Logger.error('World tick error', { error: String(err) });
      }
    }, WORLD_TICK_INTERVAL_MS);
  }

  stopTick(): void {
    if (this.intervalHandle !== null) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  protected override onDispose(): void {
    this.stopTick();
  }

  setCombatEngine(engine: CombatEngineRef): void {
    this.combatEngineRef = engine;
  }

  private combatActive(): boolean {
    return this.combatEngineRef?.isInCombat() ?? false;
  }

  private getWorld(): WorldState {
    return this.state.world as unknown as WorldState;
  }

  private ensureWorldState(): void {
    const current = this.state.world as unknown as Partial<WorldState>;
    if (!current || typeof current.activeZoneId === 'undefined') {
      this.state.world = emptyWorldState() as unknown as Record<string, unknown>;
    }
  }

  // ─────────────────────────── Zones ───────────────────────────

  enterZone(zoneId: string): Result {
    const world = this.getWorld();
    if (world.activeZoneId === zoneId) return okVoid();

    const previousZone = world.activeZoneId;
    const zoneDef = this.data.getZone(zoneId);
    if (!zoneDef) return fail('invalid_target');

    this.cleanupZone();
    world.activeZoneId = zoneId;
    world.lastEnteredAt = new Date().toISOString();

    for (const entry of zoneDef.mobPool) {
      for (let i = 0; i < entry.maxConcurrent; i++) {
        this.spawnMob(entry.mobId);
      }
    }

    Logger.info('Zone entered', { zoneId, previousZone });
    this.eventBus.emit(GameEvent.ZONE_CHANGED, {
      fromZoneId: previousZone,
      toZoneId: zoneId,
    });
    this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
    return okVoid();
  }

  travelTo(zoneId: string): Result {
    const world = this.getWorld();
    if (world.activeZoneId !== null) {
      const validation = this.validateTravel(world.activeZoneId, zoneId);
      if (!validation.ok) {
        Logger.info('Travel blocked', { toZoneId: zoneId, reason: validation.reason });
        this.eventBus.emit(GameEvent.TRAVEL_BLOCKED, { toZoneId: zoneId, reason: validation.reason });
        return validation;
      }
    }
    return this.enterZone(zoneId);
  }

  cleanupZone(): void {
    const world = this.getWorld();
    world.mobInstances = [];
    world.corpses = [];
    world.respawnTimers = [];
    world.aggroTimer.lastTickAt = 0;
  }

  /**
   * Reset the active zone for prestige ascension. Per Q3=B (Unit 7 FD),
   * corpses + respawn timers are preserved. Active mobs are cleared because they
   * are zone-specific and the player teleports back to the tutorial.
   */
  resetToZone(zoneId: string): Result {
    const zoneDef = this.data.getZone(zoneId);
    if (!zoneDef) return fail('invalid_target');
    const world = this.getWorld();
    world.mobInstances = [];
    world.activeZoneId = zoneId;
    world.lastEnteredAt = new Date().toISOString();
    for (const entry of zoneDef.mobPool) {
      for (let i = 0; i < entry.maxConcurrent; i++) {
        this.spawnMob(entry.mobId);
      }
    }
    this.eventBus.emit(GameEvent.ZONE_CHANGED, {
      fromZoneId: world.activeZoneId,
      toZoneId: zoneId,
    });
    Logger.info('Zone reset for ascension', { zoneId });
    return okVoid();
  }

  private validateTravel(fromZoneId: string, toZoneId: string): Result {
    const fromDef = this.data.getZone(fromZoneId);
    if (!fromDef) return fail('invalid_target');

    const connection = fromDef.connections.find((c) => c.toZoneId === toZoneId);
    if (!connection) return fail('invalid_target');

    if (!connection.unlockCondition) return okVoid();

    const cond = connection.unlockCondition;
    switch (cond.type) {
      case 'level': {
        const playerLevel = this.characterSystem.getCurrentLevel();
        if (playerLevel < cond.requiredLevel) return fail('level_too_low');
        return okVoid();
      }
      case 'item': {
        // v1.0: no inventory-search helper exists; conservatively block until implemented
        // (none of v1.0's connections use item unlock conditions)
        return fail('item_not_found');
      }
      case 'quest':
        return fail('invalid_target');
    }
  }

  // ─────────────────────────── Mobs ───────────────────────────

  spawnMob(mobDefId: string): MobInstance | null {
    const mobDef = this.data.getMob(mobDefId);
    if (!mobDef) {
      Logger.warn('Cannot spawn unknown mob', { mobDefId });
      return null;
    }

    const world = this.getWorld();
    const zoneId = world.activeZoneId;
    if (!zoneId) return null;
    const zone = this.data.getZone(zoneId);
    if (!zone) return null;

    const poolEntry = zone.mobPool.find((entry) => entry.mobId === mobDefId);
    if (!poolEntry) return null;
    const currentCount = world.mobInstances.filter((m) => m.mobDefId === mobDefId).length;
    if (currentCount >= poolEntry.maxConcurrent) return null;

    const instance: MobInstance = {
      id: IdGenerator.newId(),
      mobDefId,
      currentHP: mobDef.hp,
      maxHP: mobDef.hp,
      spawnedAt: Date.now(),
      inCombatWith: null,
      isAggroed: false,
      position: this.generateSpawnPosition(),
    };
    world.mobInstances.push(instance);
    Logger.debug('Mob spawned', { mobDefId, instanceId: instance.id });
    this.eventBus.emit(GameEvent.MOB_SPAWNED, {
      mobInstanceId: instance.id,
      mobId: mobDefId,
    });
    return instance;
  }

  despawnMob(instanceId: string, reason: 'killed' | 'cleanup' | 'expired'): void {
    const world = this.getWorld();
    const idx = world.mobInstances.findIndex((m) => m.id === instanceId);
    if (idx === -1) return;
    const inst = world.mobInstances[idx];
    if (!inst) return;
    world.mobInstances.splice(idx, 1);

    if (reason === 'killed') {
      const mobDef = this.data.getMob(inst.mobDefId);
      if (mobDef) {
        const timer: RespawnTimer = {
          id: IdGenerator.newId(),
          mobDefId: inst.mobDefId,
          spawnAt: Date.now() + mobDef.respawnSeconds * 1000,
        };
        world.respawnTimers.push(timer);
      }
    }

    Logger.debug('Mob despawned', { instanceId, reason });
    this.eventBus.emit(GameEvent.MOB_DESPAWNED, { mobInstanceId: instanceId });
  }

  getActiveMobs(): MobInstance[] {
    return [...this.getWorld().mobInstances];
  }

  getMobInstance(id: string): MobInstance | null {
    return this.getWorld().mobInstances.find((m) => m.id === id) ?? null;
  }

  updateMobHP(instanceId: string, delta: number): MobInstance | null {
    const inst = this.getWorld().mobInstances.find((m) => m.id === instanceId);
    if (!inst) return null;
    inst.currentHP = Math.max(0, Math.min(inst.maxHP, inst.currentHP + delta));
    if (inst.currentHP === 0) {
      return this.handleMobDeath(inst);
    }
    return inst;
  }

  // ─────────────────────────── Death / Loot ───────────────────────────

  private handleMobDeath(inst: MobInstance): MobInstance {
    const mobDef = this.data.getMob(inst.mobDefId);
    if (!mobDef) {
      this.despawnMob(inst.id, 'killed');
      return inst;
    }

    const drop = this.rollLoot(mobDef.lootTableId);
    this.deliverLoot(inst, drop);

    const playerLevel = this.characterSystem.getCurrentLevel();
    const xpAwarded = calculateXPReward(mobDef.level, playerLevel, mobDef.xpReward);
    this.characterSystem.addExperience(xpAwarded);
    this.triggerAssists(inst);

    this.eventBus.emit(GameEvent.COMBAT_MOB_DIED, {
      mobInstanceId: inst.id,
      mobId: mobDef.id,
      xpAwarded,
    });

    this.despawnMob(inst.id, 'killed');
    return inst;
  }

  rollLoot(lootTableId: string): LootDrop {
    const table = this.data.getLootTable(lootTableId);
    if (!table) return { items: [], gold: 0 };

    const items: { definitionId: string; quantity: number }[] = [];

    for (const entry of table.guaranteedDrops) {
      items.push({ definitionId: entry.itemId, quantity: entry.quantity });
    }

    for (const entry of table.randomDrops) {
      if (this.random() < entry.chance) {
        const qty = 1 + Math.floor(this.random() * entry.maxQuantity);
        items.push({ definitionId: entry.itemId, quantity: qty });
      }
    }

    for (const entry of table.rareDrops) {
      if (this.random() < entry.chance) {
        items.push({ definitionId: entry.itemId, quantity: 1 });
      }
    }

    let gold = 0;
    if (table.goldRange) {
      const span = table.goldRange.max - table.goldRange.min + 1;
      gold = table.goldRange.min + Math.floor(this.random() * span);
    }

    return { items, gold };
  }

  private deliverLoot(slainInstance: MobInstance, drop: LootDrop): void {
    const inventory = this.characterSystem.getInventory();
    if (drop.gold > 0) {
      inventory.copper += drop.gold;
      this.eventBus.emit(GameEvent.ITEM_LOOTED, { itemId: 'gold', rarity: 'common' });
    }

    const overflowItems: CorpseItem[] = [];
    for (const item of drop.items) {
      let remaining = item.quantity;
      while (remaining > 0) {
        const result = this.characterSystem.addItemToInventory(item.definitionId);
        if (result.ok) {
          remaining -= 1;
        } else {
          overflowItems.push({
            instanceId: IdGenerator.newId(),
            definitionId: item.definitionId,
            quantity: remaining,
          });
          Logger.info('Inventory full; items left on corpse', {
            itemId: item.definitionId,
            quantity: remaining,
          });
          break;
        }
      }
    }

    if (overflowItems.length > 0) {
      const world = this.getWorld();
      const corpse: CorpseInstance = {
        id: IdGenerator.newId(),
        mobDefId: slainInstance.mobDefId,
        zoneId: world.activeZoneId!,
        diedAt: Date.now(),
        expiresAt: Date.now() + CORPSE_DESPAWN_MS,
        remainingLoot: overflowItems,
        remainingGold: 0,
      };
      world.corpses.push(corpse);
      this.eventBus.emit(GameEvent.CORPSE_CREATED, {
        corpseId: corpse.id,
        mobDefId: slainInstance.mobDefId,
      });
    }
  }

  private triggerAssists(slainInstance: MobInstance): void {
    const slainDef = this.data.getMob(slainInstance.mobDefId);
    if (!slainDef || slainDef.assists.length === 0) return;

    const world = this.getWorld();
    for (const assistId of slainDef.assists) {
      for (const instance of world.mobInstances) {
        if (instance.mobDefId === assistId && !instance.isAggroed) {
          instance.isAggroed = true;
          this.eventBus.emit(GameEvent.MOB_ENGAGED_PLAYER, {
            mobInstanceId: instance.id,
            reason: 'assist',
          });
        }
      }
    }
  }

  // ─────────────────────────── Corpses ───────────────────────────

  getCorpses(): CorpseInstance[] {
    return [...this.getWorld().corpses];
  }

  lootCorpse(corpseId: string): Result {
    const world = this.getWorld();
    const corpse = world.corpses.find((c) => c.id === corpseId);
    if (!corpse) return fail('item_not_found');

    const inventory = this.characterSystem.getInventory();
    const remaining: CorpseItem[] = [];
    for (const item of corpse.remainingLoot) {
      let qty = item.quantity;
      while (qty > 0) {
        const result = this.characterSystem.addItemToInventory(item.definitionId);
        if (result.ok) {
          qty -= 1;
        } else {
          remaining.push({ ...item, quantity: qty });
          break;
        }
      }
    }
    corpse.remainingLoot = remaining;

    if (corpse.remainingGold > 0) {
      inventory.copper += corpse.remainingGold;
      corpse.remainingGold = 0;
    }

    if (corpse.remainingLoot.length === 0 && corpse.remainingGold === 0) {
      world.corpses = world.corpses.filter((c) => c.id !== corpseId);
    }
    return okVoid();
  }

  // ─────────────────────────── Tick ───────────────────────────

  tick(): void {
    const world = this.getWorld();
    if (world.activeZoneId === null) return;
    const now = Date.now();

    // 1. Fire respawn timers
    const due = world.respawnTimers.filter((t) => t.spawnAt <= now);
    for (const timer of due) {
      try {
        this.spawnMob(timer.mobDefId);
      } catch (err) {
        Logger.error('Respawn failed', { mobDefId: timer.mobDefId, error: String(err) });
      }
    }
    world.respawnTimers = world.respawnTimers.filter((t) => t.spawnAt > now);

    // 2. Expire corpses
    try {
      const expired = world.corpses.filter((c) => c.expiresAt <= now);
      for (const c of expired) {
        this.eventBus.emit(GameEvent.CORPSE_EXPIRED, { corpseId: c.id });
      }
      world.corpses = world.corpses.filter((c) => c.expiresAt > now);
    } catch (err) {
      Logger.error('Corpse expiry failed', { error: String(err) });
    }

    // 3. Aggro tick (with optional per-zone tuning)
    const zoneDef = this.data.getZone(world.activeZoneId);
    const aggroInterval = zoneDef?.aggroIntervalMs ?? AGGRO_TICK_INTERVAL_MS;
    if (now - world.aggroTimer.lastTickAt >= aggroInterval) {
      world.aggroTimer.lastTickAt = now;
      try {
        this.runAggroChecks(zoneDef);
      } catch (err) {
        Logger.error('Aggro check failed', { error: String(err) });
      }
    }

    // 4. Forward to character regen
    try {
      this.characterSystem.tick(WORLD_TICK_INTERVAL_MS);
    } catch (err) {
      Logger.error('Character tick failed', { error: String(err) });
    }
  }

  private runAggroChecks(zoneDef: ZoneDefinition | undefined): void {
    if (this.characterSystem.getCharacter().isDead) return;
    if (this.combatActive()) return;

    const chance = zoneDef?.aggroChancePerTick ?? AGGRO_CHANCE_PER_TICK;
    const world = this.getWorld();
    const eligible: { inst: MobInstance; level: number }[] = [];

    for (const inst of world.mobInstances) {
      if (inst.isAggroed || inst.inCombatWith !== null) continue;
      const def = this.data.getMob(inst.mobDefId);
      if (!def?.aggro) continue;
      if (this.random() >= chance) continue;
      eligible.push({ inst, level: def.level });
    }

    if (eligible.length === 0) return;

    eligible.sort((a, b) => b.level - a.level);
    const picked = eligible[0]!;
    picked.inst.isAggroed = true;
    Logger.info('Mob aggro initiated', {
      mobInstanceId: picked.inst.id,
      level: picked.level,
    });
    this.eventBus.emit(GameEvent.MOB_ENGAGED_PLAYER, {
      mobInstanceId: picked.inst.id,
      reason: 'aggro',
    });
  }

  private generateSpawnPosition(): { x: number; y: number } {
    return {
      x: 100 + Math.floor(this.random() * 1080),
      y: 200 + Math.floor(this.random() * 420),
    };
  }

  // ─────────────────────────── Persistence ───────────────────────────

  serializeWorld(): SerializedWorldState {
    const world = this.getWorld();
    return {
      activeZoneId: world.activeZoneId,
      lastEnteredAt: world.lastEnteredAt,
    };
  }

  applyLoaded(state: SerializedWorldState): void {
    this.ensureWorldState();
    if (state.activeZoneId) {
      this.enterZone(state.activeZoneId);
    }
  }
}

