import { MAX_IMPORT_BYTES } from '@/data/constants/SaveConstants';
import { SaveDataSchema } from '@/data/schemas/SaveData.schema';
import { type Result, type SaveData, ok, fail } from '@/data/types';
import { Logger } from '@/utils/Logger';
import { SaveCryptoUtil } from '@/utils/SaveCryptoUtil';
import { SaveBuilder } from './SaveBuilder';

export const ImportHandler = {
  async parseFile(file: File): Promise<Result<SaveData>> {
    if (file.size > MAX_IMPORT_BYTES) {
      Logger.warn('import_file_too_large', { size: file.size, cap: MAX_IMPORT_BYTES });
      return fail('import_file_too_large');
    }

    let text: string;
    try {
      text = await file.text();
    } catch (err) {
      Logger.warn('import_read_failed', { error: String(err) });
      return fail('import_read_failed');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      Logger.warn('import_not_json', { error: String(err) });
      return fail('import_not_json');
    }

    const validated = SaveDataSchema.safeParse(parsed);
    if (!validated.success) {
      Logger.warn('import_schema_invalid', { issues: validated.error.issues.slice(0, 5) });
      return fail('import_schema_invalid');
    }

    // PER-P-10: re-checksum the sanitized payload; do not trust embedded checksum.
    const data = validated.data as unknown as SaveData;
    data.updatedAt = new Date().toISOString();
    data.checksum = await SaveCryptoUtil.sha256Hex(SaveBuilder.canonicalize(data));
    Logger.info('import_complete', { characterName: data.characterName });
    return ok(data);
  },
};
