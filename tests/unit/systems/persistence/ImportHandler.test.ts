import { describe, expect, it } from 'vitest';
import { ImportHandler } from '@/systems/persistence/ImportHandler';
import { MAX_IMPORT_BYTES } from '@/data/constants/SaveConstants';

function fileFrom(text: string, name = 'save.json'): File {
  // jsdom's File doesn't implement .text(); shim it.
  const file = new File([text], name, { type: 'application/json' });
  if (typeof file.text !== 'function') {
    Object.defineProperty(file, 'text', {
      value: () => Promise.resolve(text),
      configurable: true,
    });
  }
  return file;
}

describe('ImportHandler.parseFile', () => {
  it('rejects oversize files', async () => {
    const big = 'x'.repeat(MAX_IMPORT_BYTES + 1);
    const result = await ImportHandler.parseFile(fileFrom(big));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('import_file_too_large');
  });

  it('rejects non-JSON content', async () => {
    const result = await ImportHandler.parseFile(fileFrom('not json at all'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('import_not_json');
  });

  it('rejects schema-invalid JSON', async () => {
    const result = await ImportHandler.parseFile(fileFrom('{"saveVersion": "not a number"}'));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('import_schema_invalid');
  });
});
