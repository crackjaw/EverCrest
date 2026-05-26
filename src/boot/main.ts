import Phaser from 'phaser';
import { BootScene } from './BootScene';
import { PreloadScene } from '@/scenes/PreloadScene';
import { MainMenuScene } from '@/scenes/MainMenuScene';
import { CombatScene } from '@/scenes/CombatScene';
import { GameScene } from '@/scenes/GameScene';
import { PrestigeAscensionScene } from '@/scenes/PrestigeAscensionScene';
import { Logger } from '@/utils/Logger';
import { initI18n } from '@/i18n/i18n';
import { GameErrorOverlay } from '@/ui/overlays/GameErrorOverlay';
import { DebugPanel } from '@/ui/overlays/DebugPanel';

function installGlobalErrorHandlers(): void {
  window.addEventListener('error', (event) => {
    Logger.error('Unhandled error', {
      message: event.message,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    });
    GameErrorOverlay.show({
      message: 'An unexpected error occurred.',
    });
    event.preventDefault();
  });

  window.addEventListener('unhandledrejection', (event) => {
    Logger.error('Unhandled promise rejection', {
      reason: String(event.reason),
    });
    GameErrorOverlay.show({
      message: 'An unexpected error occurred.',
    });
    event.preventDefault();
  });
}

async function bootstrap(): Promise<void> {
  installGlobalErrorHandlers();
  DebugPanel.install();
  await initI18n();

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: 1280,
    height: 720,
    backgroundColor: '#0a0a0a',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, PreloadScene, MainMenuScene, GameScene, CombatScene, PrestigeAscensionScene],
    audio: {
      disableWebAudio: false,
    },
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _game = new Phaser.Game(config);
  Logger.info('EverCrest Phaser game booted');
  // Note: the temporary SHOW_DEATH_MODAL subscriber from Unit 4 has been removed.
  // UIManager (Unit 5) owns the death modal flow. It is started via
  // GameManager.startUI() once a character is created in MainMenuScene.
}

void bootstrap();
