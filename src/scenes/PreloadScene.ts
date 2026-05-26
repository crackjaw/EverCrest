import Phaser from 'phaser';
import type { GameManager } from '@/boot/GameManager';
import { Logger } from '@/utils/Logger';
import { GameErrorOverlay } from '@/ui/overlays/GameErrorOverlay';
import { SlotMetadataStore } from '@/systems/persistence/SlotMetadataStore';

export class PreloadScene extends Phaser.Scene {
  private barBg!: Phaser.GameObjects.Rectangle;
  private barFill!: Phaser.GameObjects.Rectangle;
  private loadingText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload(): void {
    this.cameras.main.setBackgroundColor('#0a0a0a');
    this.createLoadingBar();

    this.load.on('progress', (value: number) => {
      this.barFill.width = 600 * value;
    });

    this.load.on('fileprogress', (file: Phaser.Loader.File) => {
      this.loadingText.setText(`Loading ${file.key}...`);
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      Logger.error('Failed to load asset', { key: file.key, url: file.url });
    });

    // JSON data
    this.load.json('classes', './data/classes.json');
    this.load.json('zones', './data/zones.json');
    this.load.json('mobs', './data/mobs.json');
    this.load.json('items', './data/items.json');
    this.load.json('spells', './data/spells.json');
    this.load.json('loot-tables', './data/loot-tables.json');
    this.load.json('skill-tiers', './data/skill-tiers.json');
    this.load.json('automation-abilities', './data/automation-abilities.json');
  }

  create(): void {
    const gameManager = this.registry.get('gameManager') as GameManager;
    try {
      gameManager.initialize(this.cache);
    } catch (err) {
      Logger.error('Data validation failed during PreloadScene', { error: String(err) });
      if (import.meta.env.DEV) {
        GameErrorOverlay.show({
          message:
            'Game data could not be loaded. Check the developer console for details.',
          actions: [{ label: 'Reload Page', onClick: () => location.reload() }],
        });
        return;
      }
    }

    gameManager.gameState.hasSave = this.detectSave();

    this.scene.start('MainMenuScene');
  }

  private createLoadingBar(): void {
    const { width, height } = this.scale;
    this.loadingText = this.add
      .text(width / 2, height * 0.5, 'Loading...', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#d4a017',
      })
      .setOrigin(0.5);

    this.barBg = this.add
      .rectangle(width / 2, height * 0.6, 600, 24, 0x1a1a1a)
      .setStrokeStyle(1, 0xd4a017);
    this.barFill = this.add
      .rectangle(width / 2 - 300, height * 0.6, 0, 24, 0xd4a017)
      .setOrigin(0, 0.5);
  }

  private detectSave(): boolean {
    try {
      return SlotMetadataStore.hasAnySave();
    } catch {
      return false;
    }
  }
}
