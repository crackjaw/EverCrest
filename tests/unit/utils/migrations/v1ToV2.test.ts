import { describe, expect, it } from 'vitest';
import { v1ToV2 } from '@/utils/migrations/v1ToV2';
import { emptyPrestigeState } from '@/data/types';
import fixture from '../../../fixtures/saves/v1_sample.json';

describe('v1ToV2', () => {
  it('injects emptyPrestigeState into the state slice', () => {
    const result = v1ToV2(fixture as unknown as Record<string, unknown>);
    const state = result.state as Record<string, unknown>;
    expect(state.prestige).toEqual(emptyPrestigeState());
  });

  it('preserves other state fields', () => {
    const result = v1ToV2(fixture as unknown as Record<string, unknown>);
    const state = result.state as Record<string, unknown>;
    expect((state.character as { name: string }).name).toBe('Aenor');
    expect((state.world as { activeZoneId: string }).activeZoneId).toBe('blackburrow');
  });

  it('is idempotent on already-structured prestige', () => {
    const populated = {
      ...fixture,
      state: { ...(fixture as { state: object }).state, prestige: { ...emptyPrestigeState(), ascensionCount: 3 } },
    };
    const result = v1ToV2(populated as unknown as Record<string, unknown>);
    const state = result.state as Record<string, unknown>;
    expect((state.prestige as { ascensionCount: number }).ascensionCount).toBe(3);
  });
});
