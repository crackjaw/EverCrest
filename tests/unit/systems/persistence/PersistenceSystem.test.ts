import { describe, expect, it, beforeEach } from 'vitest';
import { PersistenceSystem } from '@/systems/persistence/PersistenceSystem';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { SAVE_SLOT_COUNT } from '@/data/constants/SaveConstants';

beforeEach(() => {
  localStorage.clear();
});

describe('PersistenceSystem', () => {
  it('exposes telemetry as a snapshot (shallow clone)', () => {
    const sys = new PersistenceSystem(new EventBus(), new GameState());
    const t1 = sys.getTelemetry();
    const t2 = sys.getTelemetry();
    expect(t1).not.toBe(t2);
    expect(t1).toEqual(t2);
  });

  it('save returns invalid_slot_index for missing slot', async () => {
    const sys = new PersistenceSystem(new EventBus(), new GameState());
    const result = await sys.save();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('invalid_slot_index');
  });

  it('load rejects out-of-range slot', async () => {
    const sys = new PersistenceSystem(new EventBus(), new GameState());
    const result = await sys.load(SAVE_SLOT_COUNT);
    expect(result.ok).toBe(false);
  });

  it('deleteSave removes both keys and updates hasSave', () => {
    const gameState = new GameState();
    gameState.activeSaveSlot = 0;
    const sys = new PersistenceSystem(new EventBus(), gameState);
    localStorage.setItem('evercrest_save_slot_0', 'dummy');
    localStorage.setItem('evercrest_save_slot_0_backup', 'dummy');
    const result = sys.deleteSave(0);
    expect(result.ok).toBe(true);
    expect(localStorage.getItem('evercrest_save_slot_0')).toBeNull();
    expect(localStorage.getItem('evercrest_save_slot_0_backup')).toBeNull();
    expect(gameState.activeSaveSlot).toBeNull();
  });

  it('exportSave returns slot_empty for empty slot', () => {
    const sys = new PersistenceSystem(new EventBus(), new GameState());
    const result = sys.exportSave(0);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('slot_empty');
  });
});
