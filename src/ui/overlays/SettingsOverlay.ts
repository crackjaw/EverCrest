import type { GameManager } from '@/boot/GameManager';
import { t } from '@/i18n/i18n';
import { formatRelative } from '@/utils/RelativeTimeFormatter';
import { Logger } from '@/utils/Logger';

let activeOverlay: HTMLElement | null = null;

export const SettingsOverlay = {
  show(gameManager: GameManager): void {
    if (activeOverlay) return;

    const settings = gameManager.gameState.settings;

    const overlay = document.createElement('div');
    overlay.id = 'settings-overlay';
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'settings-overlay');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel evercrest-settings-panel';

    const heading = document.createElement('h2');
    heading.textContent = t('settings.title');
    panel.appendChild(heading);

    // Audio section
    panel.appendChild(buildSection(t('settings.audio'), [
      buildSlider(
        t('settings.music_volume'),
        'settings-music-volume',
        settings.audio.musicVolume,
        (v) => {
          settings.audio.musicVolume = v;
          gameManager.saveSettings();
        },
      ),
      buildSlider(
        t('settings.sfx_volume'),
        'settings-sfx-volume',
        settings.audio.sfxVolume,
        (v) => {
          settings.audio.sfxVolume = v;
          gameManager.saveSettings();
        },
      ),
      buildToggle(
        t('settings.master_mute'),
        'settings-master-mute',
        settings.audio.masterMute,
        (v) => {
          settings.audio.masterMute = v;
          gameManager.saveSettings();
        },
      ),
    ]));

    // Display section
    panel.appendChild(buildSection(t('settings.display'), [
      buildToggle(
        t('settings.crt_overlay'),
        'settings-crt-overlay',
        settings.display.crtScanlineOverlay,
        (v) => {
          settings.display.crtScanlineOverlay = v;
          gameManager.saveSettings();
          document.body.classList.toggle('crt-scanline', v);
        },
      ),
      buildToggle(
        t('settings.show_fps'),
        'settings-show-fps',
        settings.display.showFPSCounter,
        (v) => {
          settings.display.showFPSCounter = v;
          gameManager.saveSettings();
        },
      ),
    ]));

    // UI section — reset window positions
    const uiSection = document.createElement('div');
    uiSection.className = 'evercrest-settings-section';
    const uiHead = document.createElement('h3');
    uiHead.textContent = 'UI';
    uiSection.appendChild(uiHead);
    const resetRow = document.createElement('div');
    resetRow.className = 'evercrest-settings-row';
    const resetLabel = document.createElement('label');
    resetLabel.textContent = 'Window positions';
    resetRow.appendChild(resetLabel);
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.textContent = 'Reset to Default';
    resetBtn.setAttribute('data-testid', 'settings-reset-ui');
    resetBtn.addEventListener('click', () => {
      gameManager.uiManager?.resetLayout();
    });
    resetRow.appendChild(resetBtn);
    uiSection.appendChild(resetRow);
    panel.appendChild(uiSection);

    // Save section (Unit 6)
    panel.appendChild(buildSaveSection(gameManager));

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = t('settings.close');
    closeBtn.setAttribute('data-testid', 'settings-close');
    closeBtn.addEventListener('click', () => SettingsOverlay.hide());
    buttonRow.appendChild(closeBtn);
    panel.appendChild(buttonRow);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;
  },

  hide(): void {
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  },
};

function buildSaveSection(gameManager: GameManager): HTMLElement {
  const section = document.createElement('div');
  section.className = 'evercrest-settings-section';
  const heading = document.createElement('h3');
  heading.textContent = 'Save';
  section.appendChild(heading);

  const info = gameManager.persistenceSystem?.getLastSavedInfo() ?? null;
  const slot = gameManager.gameState.activeSaveSlot;

  const tsRow = document.createElement('div');
  tsRow.className = 'evercrest-settings-row';
  const tsLabel = document.createElement('label');
  tsLabel.textContent = 'Last saved';
  tsRow.appendChild(tsLabel);
  const tsValue = document.createElement('span');
  tsValue.setAttribute('data-testid', 'settings-last-saved');
  tsValue.textContent = info ? `${info.savedAt} (${formatRelative(info.savedAt)})` : 'never';
  tsRow.appendChild(tsValue);
  section.appendChild(tsRow);

  const btnRow = document.createElement('div');
  btnRow.className = 'evercrest-settings-row';

  const exportBtn = document.createElement('button');
  exportBtn.type = 'button';
  exportBtn.textContent = 'Export Save';
  exportBtn.setAttribute('data-testid', 'settings-export-save');
  exportBtn.disabled = slot == null;
  exportBtn.addEventListener('click', () => {
    if (slot != null) gameManager.persistenceSystem?.exportSave(slot);
  });
  btnRow.appendChild(exportBtn);

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.textContent = 'Import Save';
  importBtn.setAttribute('data-testid', 'settings-import-save');
  importBtn.disabled = slot == null;
  importBtn.addEventListener('click', () => triggerImport(gameManager));
  btnRow.appendChild(importBtn);

  section.appendChild(btnRow);
  return section;
}

function triggerImport(gameManager: GameManager): void {
  const slot = gameManager.gameState.activeSaveSlot;
  if (slot == null) return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json';
  input.style.display = 'none';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const result = await gameManager.persistenceSystem?.importSave(file, slot);
    if (result && !result.ok) {
      Logger.warn('settings_import_failed', { reason: result.reason });
      alert(`Import failed: ${result.reason}`);
    } else {
      Logger.info('settings_import_complete', { slot });
      alert('Import successful. Reload the page to apply the imported save.');
    }
  });
  document.body.appendChild(input);
  input.click();
  document.body.removeChild(input);
}

function buildSection(title: string, controls: HTMLElement[]): HTMLElement {
  const section = document.createElement('div');
  section.className = 'evercrest-settings-section';
  const heading = document.createElement('h3');
  heading.textContent = title;
  section.appendChild(heading);
  controls.forEach((c) => section.appendChild(c));
  return section;
}

function buildSlider(
  label: string,
  testId: string,
  initial: number,
  onChange: (value: number) => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'evercrest-settings-row';
  const lbl = document.createElement('label');
  lbl.textContent = label;
  row.appendChild(lbl);
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '1';
  slider.step = '0.05';
  slider.value = String(initial);
  slider.setAttribute('data-testid', testId);
  slider.addEventListener('input', () => onChange(parseFloat(slider.value)));
  row.appendChild(slider);
  return row;
}

function buildToggle(
  label: string,
  testId: string,
  initial: boolean,
  onChange: (value: boolean) => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'evercrest-settings-row';
  const lbl = document.createElement('label');
  lbl.textContent = label;
  row.appendChild(lbl);
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = initial;
  toggle.setAttribute('data-testid', testId);
  toggle.addEventListener('change', () => onChange(toggle.checked));
  row.appendChild(toggle);
  return row;
}
