import { describe, expect, it, beforeEach } from 'vitest';
import { Logger } from '@/utils/Logger';

describe('Logger', () => {
  beforeEach(() => {
    Logger.clear();
  });

  it('records info, warn, and error entries', () => {
    Logger.info('hello');
    Logger.warn('careful', { source: 'test' });
    Logger.error('boom');

    const logs = Logger.getRecentLogs();
    expect(logs).toHaveLength(3);
    expect(logs[0].level).toBe('info');
    expect(logs[1].level).toBe('warn');
    expect(logs[1].context).toEqual({ source: 'test' });
    expect(logs[2].level).toBe('error');
  });

  it('caps the ring buffer at 500 entries', () => {
    for (let i = 0; i < 600; i++) {
      Logger.info(`entry ${i}`);
    }
    const logs = Logger.getRecentLogs();
    expect(logs).toHaveLength(500);
    expect(logs[0].message).toBe('entry 100');
    expect(logs[logs.length - 1].message).toBe('entry 599');
  });

  it('produces valid JSON when exporting', () => {
    Logger.info('export test');
    const json = Logger.exportLogs();
    expect(() => JSON.parse(json)).not.toThrow();
  });
});
