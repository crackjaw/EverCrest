import { describe, expect, it } from 'vitest';
import { IdGenerator } from '@/utils/IdGenerator';

describe('IdGenerator', () => {
  it('returns a UUID-shaped string', () => {
    const id = IdGenerator.newId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('returns unique values across many calls', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      ids.add(IdGenerator.newId());
    }
    expect(ids.size).toBe(1000);
  });
});
