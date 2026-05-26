import {
  CURRENT_SETTINGS_VERSION,
  DEFAULT_SETTINGS,
  type SerializedSettings,
  type SettingsState,
} from '@/data/types';
import { Logger } from './Logger';

const SETTINGS_KEY = 'evercrest_settings';

function cloneDefaults(): SettingsState {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as SettingsState;
}

function isFiniteVolume(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
}

function clampVolume(n: unknown): number {
  if (!isFiniteVolume(n)) {
    return typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.5;
  }
  return n;
}

function validateSettings(input: unknown): SettingsState {
  const defaults = cloneDefaults();
  if (!input || typeof input !== 'object') {
    return defaults;
  }
  const obj = input as Partial<SettingsState>;
  const audio = obj.audio ?? defaults.audio;
  const display = obj.display ?? defaults.display;
  const accessibility = obj.accessibility ?? defaults.accessibility;

  return {
    audio: {
      masterMute: typeof audio.masterMute === 'boolean' ? audio.masterMute : defaults.audio.masterMute,
      musicVolume: clampVolume(audio.musicVolume),
      sfxVolume: clampVolume(audio.sfxVolume),
    },
    display: {
      crtScanlineOverlay:
        typeof display.crtScanlineOverlay === 'boolean'
          ? display.crtScanlineOverlay
          : defaults.display.crtScanlineOverlay,
      uiScale:
        typeof display.uiScale === 'number' && Number.isFinite(display.uiScale)
          ? Math.max(0.75, Math.min(1.5, display.uiScale))
          : defaults.display.uiScale,
      fontSize:
        display.fontSize === 'small' || display.fontSize === 'medium' || display.fontSize === 'large'
          ? display.fontSize
          : defaults.display.fontSize,
      showFPSCounter:
        typeof display.showFPSCounter === 'boolean'
          ? display.showFPSCounter
          : defaults.display.showFPSCounter,
    },
    accessibility: {
      highContrastMode:
        typeof accessibility.highContrastMode === 'boolean'
          ? accessibility.highContrastMode
          : defaults.accessibility.highContrastMode,
      reducedMotion:
        typeof accessibility.reducedMotion === 'boolean'
          ? accessibility.reducedMotion
          : defaults.accessibility.reducedMotion,
    },
  };
}

export class SettingsManager {
  load(): SettingsState {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) {
        return cloneDefaults();
      }
      const parsed = JSON.parse(raw) as Partial<SerializedSettings>;
      if (parsed.settingsVersion !== CURRENT_SETTINGS_VERSION) {
        Logger.warn('Settings version mismatch — resetting to defaults', {
          found: parsed.settingsVersion,
          expected: CURRENT_SETTINGS_VERSION,
        });
        return cloneDefaults();
      }
      return validateSettings(parsed.settings);
    } catch (err) {
      Logger.warn('Failed to load settings — using defaults', { error: String(err) });
      return cloneDefaults();
    }
  }

  save(settings: SettingsState): void {
    try {
      const envelope: SerializedSettings = {
        settingsVersion: CURRENT_SETTINGS_VERSION,
        settings,
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(envelope));
    } catch (err) {
      Logger.error('Failed to save settings', { error: String(err) });
    }
  }

  reset(): void {
    try {
      localStorage.removeItem(SETTINGS_KEY);
    } catch (err) {
      Logger.warn('Failed to reset settings', { error: String(err) });
    }
  }
}
