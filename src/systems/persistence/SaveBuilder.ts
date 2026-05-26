import type { GameState } from '@/core/GameState';
import { CURRENT_SAVE_VERSION, type SaveData, type CharacterState, type SerializedGameState } from '@/data/types';
import { SaveDataSchema } from '@/data/schemas/SaveData.schema';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';
import { Logger } from '@/utils/Logger';

export interface BuiltSave {
  saveData: SaveData;
  json: string;
  bytes: number;
}

function canonicalize(saveData: SaveData): string {
  // Stable serialization: exclude checksum AND sort keys recursively so the
  // digest is invariant to property insertion order. (Zod safeParse reconstructs
  // objects in schema-declared order, which previously broke checksum verification
  // on load.)
  const { checksum: _ignored, ...rest } = saveData;
  return stableStringify(rest);
}

function stableStringify(value: unknown): string {
  // Match JSON.stringify semantics for primitives and non-serializable values.
  // Importantly: undefined / function / symbol object properties are SKIPPED
  // (not emitted), and undefined array elements become null. Without this,
  // save-time and load-time canonicalize disagree on optional fields.
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol') {
    return 'null'; // only reachable for top-level / array element use
  }
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    const parts = value.map((v) =>
      v === undefined || typeof v === 'function' || typeof v === 'symbol'
        ? 'null'
        : stableStringify(v),
    );
    return '[' + parts.join(',') + ']';
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const parts: string[] = [];
  for (const k of keys) {
    const v = obj[k];
    if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
    parts.push(JSON.stringify(k) + ':' + stableStringify(v));
  }
  return '{' + parts.join(',') + '}';
}

const CHECKSUM_PLACEHOLDER = 'a'.repeat(64);

export const SaveBuilder = {
  async build(gameState: GameState, createdAt?: string): Promise<BuiltSave> {
    const now = new Date().toISOString();
    const serialized = gameState.toJSON() as SerializedGameState;
    const character = serialized.character as CharacterState;

    const draft = {
      saveVersion: CURRENT_SAVE_VERSION,
      createdAt: createdAt ?? now,
      updatedAt: now,
      characterName: character?.name ?? 'Unknown',
      characterClass: character?.classId ?? 'warrior',
      characterLevel: character?.level ?? 1,
      checksum: CHECKSUM_PLACEHOLDER,
      state: serialized,
    };

    // Project through the schema BEFORE checksum so save-time and load-time
    // canonicalize see identical shapes. Without this, runtime-only fields on
    // WorldState (mobInstances, corpses, respawnTimers, aggroTimer) leak into
    // the save-side canonicalize and get stripped by Zod on load → hash mismatch.
    const validated = SaveDataSchema.safeParse(draft);
    if (!validated.success) {
      Logger.error('save_build_schema_invalid', {
        issues: validated.error.issues.slice(0, 5),
      });
      throw new Error(
        `SaveBuilder: state failed schema validation (${validated.error.issues.length} issues)`,
      );
    }
    const saveData = validated.data as unknown as SaveData;
    const checksum = await SaveCryptoUtil.sha256Hex(canonicalize(saveData));
    saveData.checksum = checksum;
    const json = JSON.stringify(saveData);
    return { saveData, json, bytes: json.length };
  },

  canonicalize,
};
