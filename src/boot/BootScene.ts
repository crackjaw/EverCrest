import Phaser from 'phaser';
import { GameManager } from './GameManager';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    this.cameras.main.setBackgroundColor('#0a0a0a');
    this.add
      .text(this.scale.width / 2, this.scale.height / 2, 'Loading EverCrest...', {
        fontFamily: 'sans-serif',
        fontSize: '24px',
        color: '#d4a017',
      })
      .setOrigin(0.5);
  }

  create(): void {
    const gameManager = new GameManager(this.game);
    this.registry.set('gameManager', gameManager);
    this.scene.start('PreloadScene');
  }
}
