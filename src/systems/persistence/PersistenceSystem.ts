import { ServiceBase } from '@/core/ServiceBase';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import type { GameState } from '@/core/GameState';
import {
  SAVE_SLOT_COUNT,
  primaryKey,
  backupKey,
  isValidSlot,
} from '@/data/constants/SaveConstants';
import {
  type Result,
  type SaveData,
  type SlotMetadata,
  type SlotMetadataIndex,
  type SaveTimestampInfo,
  type PersistenceTelemetry,
  emptyTelemetry,
  ok,
  okVoid,
  fail,
} from '@/data/types';
import { Logger } from '@/utils/Logger';
import { SaveBuilder } from './SaveBuilder';
import { SaveWriter } from './SaveWriter';
import { SaveLoader, type LoadOutcome } from './SaveLoader';
import { SaveScheduler } from './SaveScheduler';
import { SlotMetadataStore } from './SlotMetadataStore';
import { ExportHandler } from './ExportHandler';
import { ImportHandler } from './ImportHandler';

/**
 * Orchestrator. Composes scheduler + builder + writer + loader + metadata store.
 * Public API:
 *  - save(slot?) — explicit save to active slot
 *  - load(slot)
 *  - flushSync() — sync save on tab close
 *  - exportSave(slot), importSave(file, slot)
 *  - deleteSave(slot)
 *  - getSlotMetadata(), getLastSavedInfo(), getTelemetry()
 */
export class PersistenceSystem extends ServiceBase {
  private scheduler: SaveScheduler;
  private telemetry: PersistenceTelemetry = emptyTelemetry();
  private lastSaved: SaveTimestampInfo | null = null;

  constructor(eventBus: EventBus, private readonly gameState: GameState) {
    super(eventBus);
    this.scheduler = new SaveScheduler(eventBus, {
      runAsyncSave: () => this.runScheduledSave(),
      runSyncSave: (cached) => this.runSyncSave(cached),
    });
  }

  start(): void {
    this.scheduler.start();
    Logger.info('persistence_system_started');
  }

  protected onDispose(): void {
    this.scheduler.dispose();
  }

  // ---------- Public API ----------

  async save(slot?: number): Promise<Result> {
    const target = slot ?? this.gameState.activeSaveSlot;
    if (target == null || !isValidSlot(target)) return fail('invalid_slot_index');

    const t0 = performance.now();
    let built;
    try {
      built = await SaveBuilder.build(this.gameState);
    } catch (err) {
      Logger.error('save_build_failed', { slot: target, error: String(err) });
      this.eventBus.emit(GameEvent.SAVE_FAILED, { slot: target, reason: 'save_build_failed' });
      return fail('save_build_failed');
    }

    const writeResult = SaveWriter.write(target, built.json, built.saveData);
    if (!writeResult.ok) {
      this.eventBus.emit(GameEvent.SAVE_FAILED, { slot: target, reason: writeResult.reason });
      return writeResult;
    }

    this.scheduler.setCachedBuild({ json: built.json, builtAt: Date.now() });
    this.updateMetadataAfterSave(target, built.saveData, built.bytes);
    const duration = performance.now() - t0;
    this.telemetry.saveCount += 1;
    this.telemetry.lastSaveAt = built.saveData.updatedAt;
    this.telemetry.lastSaveDurationMs = duration;
    this.lastSaved = { savedAt: built.saveData.updatedAt, slot: target };
    Logger.info('save_complete', {
      slot: target,
      saveVersion: built.saveData.saveVersion,
      bytes: built.bytes,
      durationMs: Math.round(duration),
    });
    this.eventBus.emit(GameEvent.SAVE_COMPLETED, { timestamp: built.saveData.updatedAt });
    return okVoid();
  }

  async load(slot: number): Promise<Result<LoadOutcome>> {
    if (!isValidSlot(slot)) return fail('invalid_slot_index');
    const t0 = performance.now();
    const result = await SaveLoader.load(slot);
    if (!result.ok) {
      this.telemetry.corruptionEvents += 1;
      this.eventBus.emit(GameEvent.LOAD_FAILED, { slot, reason: result.reason });
      return result;
    }
    const duration = performance.now() - t0;
    this.gameState.applySerialized(result.value.saveData.state);
    this.gameState.activeSaveSlot = slot;
    if (result.value.usedBackup) this.telemetry.backupRecoveryCount += 1;
    this.telemetry.loadCount += 1;
    this.telemetry.lastLoadDurationMs = duration;
    this.telemetry.skippedMigrationCount += result.value.skippedMigrations.length;
    this.lastSaved = { savedAt: result.value.saveData.updatedAt, slot };
    Logger.info('load_complete', {
      slot,
      saveVersion: result.value.saveData.saveVersion,
      durationMs: Math.round(duration),
      usedBackup: result.value.usedBackup,
    });
    return result;
  }

  flushSync(): void {
    this.scheduler.flushSync();
  }

  exportSave(slot: number): Result {
    if (!isValidSlot(slot)) return fail('invalid_slot_index');
    const raw = localStorage.getItem(primaryKey(slot));
    if (!raw) return fail('slot_empty');
    try {
      const parsed = JSON.parse(raw) as SaveData;
      ExportHandler.download(parsed);
      return okVoid();
    } catch (err) {
      Logger.warn('export_parse_failed_fallback_raw', { slot, error: String(err) });
      ExportHandler.downloadRawBroken(slot, raw);
      return okVoid();
    }
  }

  exportBroken(slot: number): Result {
    if (!isValidSlot(slot)) return fail('invalid_slot_index');
    const raw = SaveLoader.readRaw(slot);
    if (raw == null) return fail('slot_empty');
    ExportHandler.downloadRawBroken(slot, raw);
    return okVoid();
  }

  async importSave(file: File, slot: number): Promise<Result> {
    if (!isValidSlot(slot)) return fail('invalid_slot_index');
    const parsed = await ImportHandler.parseFile(file);
    if (!parsed.ok) return parsed;
    const data = parsed.value;
    const json = JSON.stringify(data);
    const write = SaveWriter.write(slot, json, data);
    if (!write.ok) return write;
    this.updateMetadataAfterSave(slot, data, json.length);
    Logger.info('import_save_complete', { slot, characterName: data.characterName });
    return okVoid();
  }

  deleteSave(slot: number): Result {
    if (!isValidSlot(slot)) return fail('invalid_slot_index');
    try {
      localStorage.removeItem(primaryKey(slot));
      localStorage.removeItem(backupKey(slot));
    } catch (err) {
      Logger.error('delete_save_failed', { slot, error: String(err) });
      return fail('save_primary_failed');
    }
    SlotMetadataStore.updateSlot(slot, null);
    if (this.gameState.activeSaveSlot === slot) {
      this.gameState.activeSaveSlot = null;
    }
    this.gameState.hasSave = SlotMetadataStore.hasAnySave();
    Logger.info('save_deleted', { slot });
    this.eventBus.emit(GameEvent.SAVE_DELETED, { slot });
    return okVoid();
  }

  getSlotMetadata(): SlotMetadataIndex {
    return SlotMetadataStore.read();
  }

  getLastSavedInfo(): SaveTimestampInfo | null {
    return this.lastSaved;
  }

  getTelemetry(): PersistenceTelemetry {
    return { ...this.telemetry };
  }

  getSlotCount(): number {
    return SAVE_SLOT_COUNT;
  }

  // ---------- Internals ----------

  private async runScheduledSave(): Promise<void> {
    await this.save();
  }

  private runSyncSave(cached: { json: string; builtAt: number } | null): void {
    const slot = this.gameState.activeSaveSlot;
    if (slot == null || !isValidSlot(slot)) return;
    if (!cached) {
      Logger.warn('sync_save_skipped_no_cache', { slot });
      return;
    }
    const result = SaveWriter.writeSync(slot, cached.json);
    if (result.ok) {
      Logger.info('sync_save_complete', { slot, bytes: cached.json.length });
    }
  }

  private updateMetadataAfterSave(slot: number, data: SaveData, bytes: number): void {
    const metadata: SlotMetadata = {
      slot,
      characterName: data.characterName,
      characterClass: data.characterClass,
      characterLevel: data.characterLevel,
      saveVersion: data.saveVersion,
      updatedAt: data.updatedAt,
      bytes,
    };
    SlotMetadataStore.updateSlot(slot, metadata);
    this.gameState.hasSave = true;
  }
}
