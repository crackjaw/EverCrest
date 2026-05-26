import type { CharacterClassId } from './Enums';

export interface SlotMetadata {
  slot: number;
  characterName: string;
  characterClass: CharacterClassId;
  characterLevel: number;
  saveVersion: number;
  updatedAt: string;
  bytes: number;
}

export interface SlotMetadataIndex {
  slots: (SlotMetadata | null)[];
}

export interface SaveTimestampInfo {
  savedAt: string;
  slot: number;
}

export interface MigrationResult {
  result: Record<string, unknown>;
  skipped: number[];
}

export interface PersistenceTelemetry {
  saveCount: number;
  loadCount: number;
  lastSaveAt: string | null;
  lastSaveDurationMs: number | null;
  lastLoadDurationMs: number | null;
  corruptionEvents: number;
  skippedMigrationCount: number;
  backupRecoveryCount: number;
}

export function emptyTelemetry(): PersistenceTelemetry {
  return {
    saveCount: 0,
    loadCount: 0,
    lastSaveAt: null,
    lastSaveDurationMs: null,
    lastLoadDurationMs: null,
    corruptionEvents: 0,
    skippedMigrationCount: 0,
    backupRecoveryCount: 0,
  };
}
