import { describe, expect, it } from 'vitest';
import { CombatTelemetry, type CombatTelemetryEntry } from '@/systems/combat/CombatTelemetry';

function entry(mobId: string, n: number): CombatTelemetryEntry {
  return {
    mobDefId: mobId,
    startedAt: 0,
    endedAt: n,
    durationMs: n,
    endReason: 'killed',
    damageDealt: n,
    damageTaken: 0,
    hitsLanded: 1,
    hitsMissed: 0,
    spellsCast: 0,
  };
}

describe('CombatTelemetry', () => {
  it('starts empty', () => {
    const t = new CombatTelemetry();
    expect(t.size).toBe(0);
    expect(t.getRecent()).toEqual([]);
  });

  it('FIFO-evicts oldest when buffer exceeds 100', () => {
    const t = new CombatTelemetry();
    for (let i = 0; i < 150; i++) t.push(entry('x', i));
    expect(t.size).toBe(100);
    const recent = t.getRecent();
    expect(recent[0]?.durationMs).toBe(50);    // entries 0-49 evicted
    expect(recent[99]?.durationMs).toBe(149);
  });

  it('clear empties the buffer', () => {
    const t = new CombatTelemetry();
    t.push(entry('x', 1));
    t.clear();
    expect(t.size).toBe(0);
  });

  it('getRecent returns a defensive copy', () => {
    const t = new CombatTelemetry();
    t.push(entry('x', 1));
    const a = t.getRecent();
    (a as CombatTelemetryEntry[]).push(entry('y', 2));
    expect(t.size).toBe(1);
  });
});
