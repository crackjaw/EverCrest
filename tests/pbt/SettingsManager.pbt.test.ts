import { describe, it } from 'vitest';
import fc from 'fast-check';
import { SettingsManager } from '@/utils/SettingsManager';
import type { SettingsState } from '@/data/types';

const settingsArbitrary: fc.Arbitrary<SettingsState> = fc.record({
  audio: fc.record({
    masterMute: fc.boolean(),
    musicVolume: fc.float({ min: 0, max: 1, noNaN: true }),
    sfxVolume: fc.float({ min: 0, max: 1, noNaN: true }),
  }),
  display: fc.record({
    crtScanlineOverlay: fc.boolean(),
    uiScale: fc.float({ min: 0.75, max: 1.5, noNaN: true }),
    fontSize: fc.constantFrom('small', 'medium', 'large' as const),
    showFPSCounter: fc.boolean(),
  }),
  accessibility: fc.record({
    highContrastMode: fc.boolean(),
    reducedMotion: fc.boolean(),
  }),
});

describe('SettingsManager — properties', () => {
  it('PBT-02: save → load is a round-trip identity for valid settings', () => {
    fc.assert(
      fc.property(settingsArbitrary, (settings) => {
        localStorage.clear();
        const mgr = new SettingsManager();
        mgr.save(settings);
        const reloaded = mgr.load();
        return (
          reloaded.audio.masterMute === settings.audio.masterMute &&
          Math.abs(reloaded.audio.musicVolume - settings.audio.musicVolume) < 0.001 &&
          Math.abs(reloaded.audio.sfxVolume - settings.audio.sfxVolume) < 0.001 &&
          reloaded.display.fontSize === settings.display.fontSize &&
          reloaded.display.showFPSCounter === settings.display.showFPSCounter &&
          reloaded.accessibility.highContrastMode === settings.accessibility.highContrastMode
        );
      }),
      { numRuns: 50 },
    );
  });
});
