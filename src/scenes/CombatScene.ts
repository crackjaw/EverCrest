import Phaser from 'phaser';
import type { GameManager } from '@/boot/GameManager';
import { GameEvent } from '@/core/GameEvents';
import { Logger } from '@/utils/Logger';

const SLOT_COUNT = 9;
const SLOT_WIDTH = 56;
const SLOT_HEIGHT = 56;
const SLOT_GAP = 4;

interface ActionSlotEls {
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  hotkey: Phaser.GameObjects.Text;
  cooldownOverlay: Phaser.GameObjects.Rectangle;
}

/**
 * Combat visual effects scene. Launched on COMBAT_STARTED, stopped on COMBAT_ENDED
 * (Pattern CO-11). Renders damage numbers + action bar (Pattern UI-13).
 */
export class CombatScene extends Phaser.Scene {
  private unsubscribes: (() => void)[] = [];
  private actionSlots: ActionSlotEls[] = [];

  constructor() {
    super({ key: 'CombatScene' });
  }

  create(): void {
    const gameManager = this.registry.get('gameManager') as GameManager | undefined;
    if (!gameManager) {
      Logger.warn('CombatScene started without GameManager');
      return;
    }
    const eventBus = gameManager.eventBus;

    this.unsubscribes.push(
      eventBus.on(GameEvent.DAMAGE_DEALT, (payload) => this.showDamageNumber(payload)),
    );
    this.unsubscribes.push(
      eventBus.on(GameEvent.COMBAT_MISS, () => this.showMissText()),
    );
    this.unsubscribes.push(
      eventBus.on(GameEvent.COMBAT_ENDED, () => this.scene.stop('CombatScene')),
    );
    this.unsubscribes.push(
      eventBus.on(GameEvent.SPELL_CAST_COMPLETED, () => this.refreshActionBar(gameManager)),
    );
    this.unsubscribes.push(
      eventBus.on(GameEvent.STAT_CHANGED, () => this.refreshActionBar(gameManager)),
    );

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const unsub of this.unsubscribes) unsub();
      this.unsubscribes = [];
      this.actionSlots = [];
    });

    this.buildActionBar(gameManager);
  }

  private showDamageNumber(payload: { damage: number; attackerId: string }): void {
    const { width, height } = this.scale;
    const offsetX = (Math.random() - 0.5) * 60;
    const color = payload.attackerId === 'player' ? '#ffffff' : '#d44a17';
    const text = this.add.text(
      width / 2 + offsetX,
      height / 2 - 20,
      String(payload.damage),
      { fontFamily: 'monospace', fontSize: '20px', color },
    );
    this.tweens.add({
      targets: text,
      y: text.y - 50,
      alpha: 0,
      duration: 1000,
      onComplete: () => text.destroy(),
    });
  }

  private showMissText(): void {
    const { width, height } = this.scale;
    const text = this.add.text(width / 2, height / 2 - 20, 'miss', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#888888',
    });
    this.tweens.add({
      targets: text,
      y: text.y - 30,
      alpha: 0,
      duration: 700,
      onComplete: () => text.destroy(),
    });
  }

  private buildActionBar(gameManager: GameManager): void {
    const totalWidth = SLOT_COUNT * SLOT_WIDTH + (SLOT_COUNT - 1) * SLOT_GAP;
    const startX = (this.scale.width - totalWidth) / 2;
    const y = this.scale.height - 70;

    for (let i = 0; i < SLOT_COUNT; i++) {
      const x = startX + i * (SLOT_WIDTH + SLOT_GAP);
      const bg = this.add
        .rectangle(x + SLOT_WIDTH / 2, y + SLOT_HEIGHT / 2, SLOT_WIDTH, SLOT_HEIGHT, 0x1a1a1a)
        .setStrokeStyle(1, 0x6a4f0a)
        .setInteractive({ useHandCursor: true });

      const label = this.add
        .text(x + SLOT_WIDTH / 2, y + SLOT_HEIGHT / 2, '', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#e8e8e8',
        })
        .setOrigin(0.5);

      const hotkey = this.add.text(x + 4, y + 2, String(i + 1), {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#d4a017',
      });

      const cooldownOverlay = this.add
        .rectangle(x + SLOT_WIDTH / 2, y + SLOT_HEIGHT / 2, SLOT_WIDTH, SLOT_HEIGHT, 0x000000, 0.5)
        .setVisible(false);

      bg.on('pointerdown', () => gameManager.combatEngine?.castSpell(i));

      this.actionSlots.push({ bg, label, hotkey, cooldownOverlay });
    }

    this.refreshActionBar(gameManager);
  }

  private refreshActionBar(gameManager: GameManager): void {
    const character = gameManager.characterSystem?.getCharacter();
    if (!character) return;
    for (let i = 0; i < SLOT_COUNT; i++) {
      const slot = this.actionSlots[i];
      if (!slot) continue;
      const spellId = character.memorizedSpells[i];
      if (spellId) {
        const def = gameManager.dataManager.getSpell(spellId);
        slot.label.setText(def?.name.slice(0, 6) ?? spellId.slice(0, 6));
        slot.bg.setStrokeStyle(1, 0xd4a017);
      } else {
        slot.label.setText('');
        slot.bg.setStrokeStyle(1, 0x6a4f0a);
      }
      const onCooldown = Date.now() < (character.memorizedCooldowns[i] ?? 0);
      slot.cooldownOverlay.setVisible(onCooldown);
    }
  }
}
