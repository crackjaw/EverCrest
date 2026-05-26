import Phaser from 'phaser';
import type { GameManager } from '@/boot/GameManager';
import { GameEvent } from '@/core/GameEvents';
import { Logger } from '@/utils/Logger';

interface AscensionSceneData {
  shardsAwarded: number;
}

const PHRASE_DURATION_MS = 1_000;
const FADE_MS = 800;
const HOLD_MS = 200;
const TOTAL_MS = 3_000;

export class PrestigeAscensionScene extends Phaser.Scene {
  private activeTweens: Phaser.Tweens.Tween[] = [];
  private exitTimer: Phaser.Time.TimerEvent | null = null;
  private exited = false;

  constructor() {
    super({ key: 'PrestigeAscensionScene' });
  }

  create(data: AscensionSceneData): void {
    const gm = this.registry.get('gameManager') as GameManager | undefined;
    gm?.eventBus.emit(GameEvent.PRESTIGE_POP_ENTERED, {});
    Logger.info('pop_scene_entered', { shardsAwarded: data.shardsAwarded });

    this.cameras.main.setBackgroundColor('#000000');

    const phrases = [
      'Your spirit fractures…',
      `${data.shardsAwarded} planar shard${data.shardsAwarded === 1 ? '' : 's'} crystallize.`,
      'You return to walk again.',
    ];

    const cx = this.scale.width / 2;
    const cy = this.scale.height / 2;

    phrases.forEach((text, i) => {
      const textObj = this.add
        .text(cx, cy, text, {
          fontFamily: '"IM Fell DW Pica", serif',
          fontSize: '32px',
          color: '#e8e0c8',
          align: 'center',
        })
        .setOrigin(0.5, 0.5)
        .setAlpha(0);
      const tween = this.tweens.add({
        targets: textObj,
        alpha: { from: 0, to: 1 },
        duration: FADE_MS,
        delay: i * PHRASE_DURATION_MS,
        hold: HOLD_MS,
        yoyo: false,
      });
      this.activeTweens.push(tween);
    });

    this.input.keyboard?.on('keydown-ESC', () => this.skip());
    this.exitTimer = this.time.delayedCall(TOTAL_MS, () => this.exit());

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.activeTweens = [];
      this.exitTimer?.remove();
    });
  }

  private skip(): void {
    for (const t of this.activeTweens) t.stop();
    this.activeTweens = [];
    this.exit();
  }

  private exit(): void {
    if (this.exited) return;
    this.exited = true;
    const gm = this.registry.get('gameManager') as GameManager | undefined;
    gm?.eventBus.emit(GameEvent.PRESTIGE_POP_EXITED, {});
    Logger.info('pop_scene_exited');
    this.scene.start('MainMenuScene');
  }
}
