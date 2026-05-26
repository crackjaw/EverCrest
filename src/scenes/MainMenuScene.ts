import Phaser from 'phaser';
import type { GameManager } from '@/boot/GameManager';
import { CharacterCreatorOverlay } from '@/ui/overlays/CharacterCreatorOverlay';
import { SettingsOverlay } from '@/ui/overlays/SettingsOverlay';
import { CreditsOverlay } from '@/ui/overlays/CreditsOverlay';
import { DeleteSaveConfirmation } from '@/ui/overlays/DeleteSaveConfirmation';
import { SaveCorruptionModal, type CorruptionReason } from '@/ui/overlays/SaveCorruptionModal';
import { HelpOverlay } from '@/ui/overlays/HelpOverlay';
import { SAVE_SLOT_COUNT } from '@/data/constants/SaveConstants';
import type { SlotMetadata } from '@/data/types';
import { Logger } from '@/utils/Logger';
import { formatRelative } from '@/utils/RelativeTimeFormatter';
import { t } from '@/i18n/i18n';

export class MainMenuScene extends Phaser.Scene {
  private mountEl: HTMLElement | null = null;

  constructor() {
    super({ key: 'MainMenuScene' });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#050505');
    const gameManager = this.registry.get('gameManager') as GameManager;

    document.body.classList.toggle(
      'crt-scanline',
      gameManager.gameState.settings.display.crtScanlineOverlay,
    );

    this.mountMainMenu(gameManager);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unmountMainMenu());
  }

  private mountMainMenu(gameManager: GameManager): void {
    const overlayHost = document.getElementById('ui-overlay');
    if (!overlayHost) {
      Logger.error('UI overlay host not found in DOM');
      return;
    }

    const root = document.createElement('div');
    root.id = 'main-menu-root';
    root.className = 'evercrest-main-menu';
    root.setAttribute('data-testid', 'main-menu');

    // Logo
    const logo = document.createElement('div');
    logo.className = 'evercrest-logo';
    logo.textContent = t('main_menu.title');
    root.appendChild(logo);

    // Save slot picker (replaces server-select table; preserves layout slot)
    const slotPicker = this.buildSlotPicker(gameManager);
    root.appendChild(slotPicker);

    // Sidebar buttons
    const sidebar = document.createElement('div');
    sidebar.className = 'evercrest-sidebar-buttons';
    const settingsBtn = this.createButton(t('main_menu.settings'), 'main-menu-settings', () =>
      SettingsOverlay.show(gameManager),
    );
    sidebar.appendChild(settingsBtn);
    const creditsBtn = this.createButton(t('main_menu.credits'), 'main-menu-credits', () =>
      CreditsOverlay.show(),
    );
    sidebar.appendChild(creditsBtn);
    root.appendChild(sidebar);

    // Quit button
    const quit = document.createElement('div');
    quit.className = 'evercrest-quit-button';
    const quitBtn = this.createButton(t('main_menu.quit'), 'main-menu-quit', () => {
      if (confirm(t('main_menu.quit_confirm'))) {
        window.close();
      }
    });
    quit.appendChild(quitBtn);
    root.appendChild(quit);

    overlayHost.appendChild(root);
    this.mountEl = root;
  }

  private createButton(label: string, testId: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.setAttribute('data-testid', testId);
    btn.addEventListener('click', onClick);
    return btn;
  }

  private buildSlotPicker(gameManager: GameManager): HTMLElement {
    const table = document.createElement('div');
    table.className = 'evercrest-server-table';
    table.setAttribute('data-testid', 'main-menu-slot-picker');

    const tableTitle = document.createElement('div');
    tableTitle.className = 'evercrest-server-table-title';
    tableTitle.textContent = 'Select Character';
    table.appendChild(tableTitle);

    const headers = document.createElement('div');
    headers.className = 'evercrest-server-table-headers';
    ['Slot', 'Character', 'Last Saved', ''].forEach((h) => {
      const col = document.createElement('div');
      col.textContent = h;
      headers.appendChild(col);
    });
    table.appendChild(headers);

    const metadata = gameManager.persistenceSystem?.getSlotMetadata().slots ?? [];
    for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
      const row = this.buildSlotRow(gameManager, i, metadata[i] ?? null);
      table.appendChild(row);
    }

    return table;
  }

  private buildSlotRow(
    gameManager: GameManager,
    slot: number,
    metadata: SlotMetadata | null,
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'evercrest-server-table-row';
    row.setAttribute('data-testid', `slot-row-${slot}`);

    const slotCol = document.createElement('div');
    slotCol.textContent = `Slot ${slot + 1}`;
    row.appendChild(slotCol);

    const charCol = document.createElement('div');
    if (metadata) {
      charCol.textContent = `${metadata.characterName} — Lv ${metadata.characterLevel} ${metadata.characterClass}`;
    } else {
      charCol.textContent = '(empty)';
      charCol.classList.add('evercrest-slot-empty');
    }
    row.appendChild(charCol);

    const savedCol = document.createElement('div');
    savedCol.textContent = metadata ? formatRelative(metadata.updatedAt) : '';
    row.appendChild(savedCol);

    const actionCol = document.createElement('div');
    actionCol.className = 'evercrest-slot-actions';
    if (metadata) {
      const continueBtn = this.createButton(
        t('main_menu.enter_world'),
        `slot-continue-${slot}`,
        () => this.handleContinueSlot(gameManager, slot),
      );
      continueBtn.classList.add('evercrest-slot-continue');
      actionCol.appendChild(continueBtn);

      const deleteBtn = this.createButton('Delete', `slot-delete-${slot}`, () =>
        this.handleDeleteSlot(gameManager, slot, metadata),
      );
      deleteBtn.classList.add('evercrest-button-danger');
      actionCol.appendChild(deleteBtn);
    } else {
      const playBtn = this.createButton(t('main_menu.play'), `slot-play-${slot}`, () =>
        this.handleNewCharacterInSlot(gameManager, slot),
      );
      playBtn.classList.add('evercrest-play-button');
      playBtn.setAttribute('data-testid', `main-menu-play-button-${slot}`);
      actionCol.appendChild(playBtn);
    }
    row.appendChild(actionCol);

    return row;
  }

  private handleNewCharacterInSlot(gameManager: GameManager, slot: number): void {
    const classes = gameManager.dataManager.getAllClasses();
    if (classes.length === 0) {
      Logger.error('No classes available for character creation');
      return;
    }
    CharacterCreatorOverlay.show({
      availableClasses: classes,
      onCancel: () => Logger.debug('Character creation cancelled'),
      onCreate: (classId, name) => {
        Logger.info('New character created', { classId, name, slot });
        gameManager.gameState.activeSaveSlot = slot;
        gameManager.characterSystem?.initNewCharacter(classId, name);
        this.unmountMainMenu();
        // Start UI BEFORE entering zone so the combat log subscribes to ZONE_CHANGED in time.
        gameManager.startUI();
        gameManager.worldSystem?.enterZone('surefall_glade');
        gameManager.startWorld();
        this.scene.start('GameScene');
        // First-time players: show the controls overlay
        HelpOverlay.showIfFirstTime();
        void gameManager.persistenceSystem?.save(slot).then((result) => {
          if (!result.ok) {
            Logger.error('Initial save failed', { reason: result.reason });
          }
        });
      },
    });
  }

  private async handleContinueSlot(gameManager: GameManager, slot: number): Promise<void> {
    const result = await gameManager.persistenceSystem?.load(slot);
    if (!result || !result.ok) {
      const reason = (result?.ok === false ? result.reason : 'integrity_check_failed') as string;
      const corruptionReason: CorruptionReason =
        reason === 'load_json_parse_failed'
          ? 'json_parse_error'
          : reason === 'load_checksum_mismatch'
            ? 'integrity_check_failed'
            : reason === 'load_schema_invalid'
              ? 'migration_failed'
              : 'integrity_check_failed';
      SaveCorruptionModal.show({
        reason: corruptionReason,
        rawSaveData: gameManager.persistenceSystem ? '' : '',
        onTryAgain: () => void this.handleContinueSlot(gameManager, slot),
        onReset: () => {
          gameManager.persistenceSystem?.deleteSave(slot);
          this.refreshSlotPicker(gameManager);
        },
        onExport: () => {
          gameManager.persistenceSystem?.exportBroken(slot);
        },
      });
      return;
    }
    // Post-load: re-enter the saved zone to repopulate the mob pool. The world
    // slice only persists {activeZoneId, lastEnteredAt}; runtime mob arrays are
    // rebuilt fresh on each session via worldSystem.enterZone.
    const pendingZone = gameManager.gameState.pendingZoneIdAfterLoad ?? 'surefall_glade';
    gameManager.gameState.pendingZoneIdAfterLoad = null;
    gameManager.worldSystem?.enterZone(pendingZone);

    this.unmountMainMenu();
    gameManager.startUI();
    gameManager.startWorld();
    this.scene.start('GameScene');
  }

  private handleDeleteSlot(
    gameManager: GameManager,
    slot: number,
    metadata: SlotMetadata,
  ): void {
    DeleteSaveConfirmation.show({
      metadata,
      onConfirm: () => {
        gameManager.persistenceSystem?.deleteSave(slot);
        this.refreshSlotPicker(gameManager);
      },
      onCancel: () => Logger.debug('Delete save cancelled', { slot }),
    });
  }

  private refreshSlotPicker(gameManager: GameManager): void {
    if (!this.mountEl) return;
    const oldPicker = this.mountEl.querySelector('[data-testid="main-menu-slot-picker"]');
    if (oldPicker) {
      const newPicker = this.buildSlotPicker(gameManager);
      oldPicker.replaceWith(newPicker);
    }
  }

  private unmountMainMenu(): void {
    if (this.mountEl) {
      this.mountEl.remove();
      this.mountEl = null;
    }
  }

}
