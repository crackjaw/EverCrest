export const CURRENT_SETTINGS_VERSION = 1;

export type FontSizeOption = 'small' | 'medium' | 'large';

export interface SettingsState {
  audio: {
    masterMute: boolean;
    musicVolume: number;
    sfxVolume: number;
  };
  display: {
    crtScanlineOverlay: boolean;
    uiScale: number;
    fontSize: FontSizeOption;
    showFPSCounter: boolean;
  };
  accessibility: {
    highContrastMode: boolean;
    reducedMotion: boolean;
  };
}

export interface SerializedSettings {
  settingsVersion: number;
  settings: SettingsState;
}

export const DEFAULT_SETTINGS: SettingsState = {
  audio: {
    masterMute: false,
    musicVolume: 0.8,
    sfxVolume: 1.0,
  },
  display: {
    crtScanlineOverlay: true,
    uiScale: 1.0,
    fontSize: 'medium',
    showFPSCounter: false,
  },
  accessibility: {
    highContrastMode: false,
    reducedMotion: false,
  },
};
