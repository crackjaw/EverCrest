import { describe, expect, it } from 'vitest';
import { slugify } from '@/utils/Slugify';

describe('slugify', () => {
  it('lowercases and replaces non-alphanumeric with underscore', () => {
    expect(slugify('Aenor the Bold!')).toBe('aenor_the_bold_');
  });

  it('truncates to 24 chars', () => {
    expect(slugify('a'.repeat(50))).toHaveLength(24);
  });

  it('returns "character" for empty input', () => {
    expect(slugify('')).toBe('character');
  });

  it('replaces non-alphanumeric with underscores (does not produce empty)', () => {
    expect(slugify('!@#$%')).toBe('_____');
  });

  it('preserves digits', () => {
    expect(slugify('Player123')).toBe('player123');
  });
});
