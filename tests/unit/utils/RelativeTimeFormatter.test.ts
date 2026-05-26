import { describe, expect, it } from 'vitest';
import { formatRelative } from '@/utils/RelativeTimeFormatter';

const now = new Date('2026-05-24T12:00:00Z').getTime();

describe('formatRelative', () => {
  it('returns "just now" for under 5 seconds', () => {
    expect(formatRelative('2026-05-24T11:59:58Z', now)).toBe('just now');
  });

  it('returns seconds for under 1 minute', () => {
    expect(formatRelative('2026-05-24T11:59:30Z', now)).toBe('30s ago');
  });

  it('returns minutes for under 1 hour', () => {
    expect(formatRelative('2026-05-24T11:30:00Z', now)).toBe('30m ago');
  });

  it('returns hours for under 1 day', () => {
    expect(formatRelative('2026-05-24T06:00:00Z', now)).toBe('6h ago');
  });

  it('returns days for over 24h', () => {
    expect(formatRelative('2026-05-22T12:00:00Z', now)).toBe('2d ago');
  });

  it('returns "unknown" for unparseable input', () => {
    expect(formatRelative('not-a-date', now)).toBe('unknown');
  });
});
