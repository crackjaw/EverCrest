import { describe, expect, it, beforeEach } from 'vitest';
import { SettingsManager } from '@/utils/SettingsManager';
import { DEFAULT_SETTINGS } from '@/data/types';

describe('SettingsManager', () => {
  let manager: SettingsManager;

  beforeEach(() => {
    localStorage.clear();
    manager = new SettingsManager();
  });

  it('returns defaults when no save exists', () => {
    const loaded = manager.load();
    expect(loaded).toEqual(DEFAULT_SETTINGS);
  });

  it('persists and reloads settings', () => {
    const updated = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    updated.audio.musicVolume = 0.25;
    updated.display.showFPSCounter = true;
    manager.save(updated);

    const reloaded = manager.load();
    expect(reloaded.audio.musicVolume).toBe(0.25);
    expect(reloaded.display.showFPSCounter).toBe(true);
  });

  it('coerces invalid persisted values back to safe ranges', () => {
    localStorage.setItem(
      'evercrest_settings',
      JSON.stringify({
        settingsVersion: 1,
        settings: {
          audio: { masterMute: 'maybe', musicVolume: 99, sfxVolume: -1 },
          display: { uiScale: 99, fontSize: 'huge', showFPSCounter: 'yes', crtScanlineOverlay: 1 },
          accessibility: { highContrastMode: null, reducedMotion: 'no' },
        },
      }),
    );
    const loaded = manager.load();
    expect(loaded.audio.musicVolume).toBeGreaterThanOrEqual(0);
    expect(loaded.audio.musicVolume).toBeLessThanOrEqual(1);
    expect(loaded.audio.sfxVolume).toBeGreaterThanOrEqual(0);
    expect(['small', 'medium', 'large']).toContain(loaded.display.fontSize);
    expect(loaded.display.uiScale).toBeLessThanOrEqual(1.5);
  });

  it('reset removes the saved settings', () => {
    manager.save(DEFAULT_SETTINGS);
    expect(localStorage.getItem('evercrest_settings')).not.toBeNull();
    manager.reset();
    expect(localStorage.getItem('evercrest_settings')).toBeNull();
  });
});
