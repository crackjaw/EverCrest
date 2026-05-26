import type { GameManager } from '@/boot/GameManager';
import { GameEvent } from '@/core/GameEvents';
import type { Unsubscribe } from '@/core/EventBus';
import { ASCENSION_LEVEL_THRESHOLD } from '@/data/constants/PrestigeConstants';
import { TOOLBAR_BUTTONS, type ToolbarButton } from '@/data/types';
import { SettingsOverlay } from '@/ui/overlays/SettingsOverlay';
import { MerchantOverlay } from '@/ui/overlays/MerchantOverlay';
import { HelpOverlay } from '@/ui/overlays/HelpOverlay';
import { WikiOverlay } from '@/ui/overlays/WikiOverlay';
import { formatRelative } from '@/utils/RelativeTimeFormatter';
import type { UIManager } from './UIManager';

const TIMESTAMP_REFRESH_MS = 30_000;

export class Toolbar {
  private el: HTMLElement | null = null;
  private timestampEl: HTMLElement | null = null;
  private timestampTimer: number | null = null;
  private saveCompletedUnsub: Unsubscribe | null = null;
  private prestigeButtonEl: HTMLElement | null = null;
  private thresholdUnsub: Unsubscribe | null = null;
  private glowTimer: number | null = null;

  constructor(
    private readonly uiManager: UIManager,
    private readonly gameManager: GameManager,
  ) {}

  mount(): void {
    if (this.el) return;
    const el = document.createElement('div');
    el.className = 'evercrest-toolbar';
    el.setAttribute('data-testid', 'evercrest-toolbar');

    for (const btn of TOOLBAR_BUTTONS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = btn.label;
      button.setAttribute('data-testid', `toolbar-${btn.id}`);
      if (btn.isSettings) button.classList.add('settings-button');
      if (btn.id === 'tb_prestige') {
        this.prestigeButtonEl = button;
        button.style.display = 'none';
      }
      button.addEventListener('click', () => this.handleButtonClick(btn));
      el.appendChild(button);
    }

    const timestamp = document.createElement('span');
    timestamp.className = 'evercrest-toolbar-timestamp';
    timestamp.setAttribute('data-testid', 'toolbar-save-timestamp');
    timestamp.setAttribute('aria-live', 'polite');
    el.appendChild(timestamp);
    this.timestampEl = timestamp;

    document.body.appendChild(el);
    this.el = el;

    this.refreshTimestamp();
    this.timestampTimer = window.setInterval(() => this.refreshTimestamp(), TIMESTAMP_REFRESH_MS);
    this.saveCompletedUnsub = this.gameManager.eventBus.on(GameEvent.SAVE_COMPLETED, () =>
      this.refreshTimestamp(),
    );

    this.thresholdUnsub = this.gameManager.eventBus.on(
      GameEvent.PRESTIGE_THRESHOLD_REACHED,
      () => this.revealPrestigeButton(),
    );
    // Proactive check on mount: reveal if already past threshold (e.g., loaded save)
    const level = this.gameManager.characterSystem?.getCurrentLevel() ?? 0;
    if (level >= ASCENSION_LEVEL_THRESHOLD) this.revealPrestigeButton(true);
  }

  private revealPrestigeButton(skipAnimation = false): void {
    if (!this.prestigeButtonEl) return;
    if (this.prestigeButtonEl.style.display !== 'none') return; // idempotent
    this.prestigeButtonEl.style.display = '';
    if (skipAnimation) return;
    this.prestigeButtonEl.classList.add('prestige-reveal-anim');
    window.setTimeout(() => this.prestigeButtonEl?.classList.add('prestige-glow-pulse'), 400);
    this.glowTimer = window.setTimeout(
      () => this.prestigeButtonEl?.classList.remove('prestige-glow-pulse'),
      2_200,
    );
  }

  private refreshTimestamp(): void {
    if (!this.timestampEl) return;
    const info = this.gameManager.persistenceSystem?.getLastSavedInfo() ?? null;
    this.timestampEl.textContent = info ? `Saved ${formatRelative(info.savedAt)}` : '';
  }

  private handleButtonClick(btn: ToolbarButton): void {
    if (btn.isSettings) {
      SettingsOverlay.show(this.gameManager);
    } else if (btn.isMerchant) {
      MerchantOverlay.show(this.gameManager);
    } else if (btn.isHelp) {
      HelpOverlay.show();
    } else if (btn.isWiki) {
      WikiOverlay.show(this.gameManager);
    } else if (btn.panelId) {
      this.uiManager.togglePanel(btn.panelId);
    }
  }

  dispose(): void {
    if (this.timestampTimer != null) {
      window.clearInterval(this.timestampTimer);
      this.timestampTimer = null;
    }
    if (this.glowTimer != null) {
      window.clearTimeout(this.glowTimer);
      this.glowTimer = null;
    }
    this.saveCompletedUnsub?.();
    this.saveCompletedUnsub = null;
    this.thresholdUnsub?.();
    this.thresholdUnsub = null;
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
    this.timestampEl = null;
    this.prestigeButtonEl = null;
  }
}
