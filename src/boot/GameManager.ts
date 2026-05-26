import type Phaser from 'phaser';
import { EventBus } from '@/core/EventBus';
import { GameState } from '@/core/GameState';
import { DataManager } from '@/data/DataManager';
import { SettingsManager } from '@/utils/SettingsManager';
import { Logger } from '@/utils/Logger';
import { AudioManager } from '@/audio/AudioManager';
import { Sfx } from '@/audio/Sfx';
import { CharacterSystem } from '@/systems/character/CharacterSystem';
import { WorldSystem } from '@/systems/world/WorldSystem';
import { CombatEngine } from '@/systems/combat/CombatEngine';
import { AutomationSystem } from '@/systems/combat/AutomationSystem';
import { PersistenceSystem } from '@/systems/persistence/PersistenceSystem';
import { SlotMetadataStore } from '@/systems/persistence/SlotMetadataStore';
import { PrestigeSystem } from '@/systems/prestige/PrestigeSystem';
import { UIManager } from '@/ui/UIManager';

/**
 * GameManager orchestrates all services. It is created in BootScene and
 * stored in `Phaser.Game.registry` under the key `'gameManager'`.
 *
 * Long-lived services are created in `initialize()` (after PreloadScene loads JSON).
 * Phaser-context services (AudioManager, UIManager) are created later via lazy initializers.
 */
export class GameManager {
  readonly eventBus: EventBus;
  readonly gameState: GameState;
  readonly settingsManager: SettingsManager;
  readonly dataManager: DataManager;
  characterSystem: CharacterSystem | null = null;
  worldSystem: WorldSystem | null = null;
  combatEngine: CombatEngine | null = null;
  automationSystem: AutomationSystem | null = null;
  audioManager: AudioManager | null = null;
  uiManager: UIManager | null = null;
  persistenceSystem: PersistenceSystem | null = null;
  prestigeSystem: PrestigeSystem | null = null;
  sfx: Sfx | null = null;

  private initialized = false;

  constructor(public readonly phaserGame: Phaser.Game) {
    this.eventBus = new EventBus();
    this.gameState = new GameState();
    this.settingsManager = new SettingsManager();
    this.dataManager = new DataManager();
    this.gameState.settings = this.settingsManager.load();
  }

  initialize(cache: Phaser.Cache.CacheManager): void {
    if (this.initialized) {
      Logger.warn('GameManager already initialized');
      return;
    }
    this.dataManager.validateAllData(cache);
    this.characterSystem = new CharacterSystem(this.eventBus, this.gameState, this.dataManager);
    this.worldSystem = new WorldSystem(
      this.eventBus,
      this.gameState,
      this.dataManager,
      this.characterSystem,
    );
    this.combatEngine = new CombatEngine(
      this.eventBus,
      this.gameState,
      this.dataManager,
      this.characterSystem,
      this.worldSystem,
    );
    this.automationSystem = new AutomationSystem(
      this.eventBus,
      this.gameState,
      this.dataManager,
      this.characterSystem,
    );
    // Bidirectional setter wiring (Pattern CO-07)
    this.combatEngine.setAutomation(this.automationSystem);
    this.automationSystem.setCombatEngine(this.combatEngine);
    // World ↔ Combat link (NFR-U4-ARCH-04 + Pattern WO-09)
    this.worldSystem.setCombatEngine(this.combatEngine);
    this.persistenceSystem = new PersistenceSystem(this.eventBus, this.gameState);
    this.persistenceSystem.start();
    this.gameState.hasSave = SlotMetadataStore.hasAnySave();
    this.prestigeSystem = new PrestigeSystem(
      this.eventBus,
      this.gameState,
      this.characterSystem,
      this.worldSystem,
      this.automationSystem,
      this.phaserGame,
      () => (this.gameState.combat as { inCombat?: boolean }).inCombat ?? false,
    );
    this.characterSystem.setPrestigeSystem(this.prestigeSystem);
    this.automationSystem.setPrestigeSystem(this.prestigeSystem);
    this.prestigeSystem.start();
    this.sfx = new Sfx(this.eventBus, this.gameState);
    this.sfx.start();
    this.initialized = true;
    Logger.info('GameManager initialized');
  }

  /** Called by GameScene.create() to begin world + combat ticks (Patterns WO-05 + CO-11). */
  startWorld(): void {
    this.worldSystem?.startTick();
    this.combatEngine?.startTick();
  }

  /** Called by GameScene.shutdown() to pause the world + combat ticks. */
  stopWorld(): void {
    this.worldSystem?.stopTick();
    this.combatEngine?.stopTick();
  }

  /** Lazily instantiate UIManager once DOM is available (Pattern from Unit 5). */
  startUI(): UIManager {
    if (this.uiManager) return this.uiManager;
    this.uiManager = new UIManager(this.eventBus, this.gameState, this);
    this.uiManager.initialize();
    return this.uiManager;
  }

  stopUI(): void {
    this.uiManager?.dispose();
    this.uiManager = null;
  }

  initAudio(
    phaserSound: Phaser.Sound.BaseSoundManager,
    phaserLoader: Phaser.Loader.LoaderPlugin,
  ): AudioManager {
    if (this.audioManager) return this.audioManager;
    this.audioManager = new AudioManager(
      this.eventBus,
      this.gameState,
      phaserSound,
      phaserLoader,
      this.dataManager,
    );
    return this.audioManager;
  }

  saveSettings(): void {
    this.settingsManager.save(this.gameState.settings);
    this.audioManager?.applySettings();
    this.sfx?.applyVolume();
  }

  shutdown(): void {
    this.uiManager?.dispose();
    this.uiManager = null;
    this.audioManager?.dispose();
    this.audioManager = null;
    this.sfx?.dispose();
    this.sfx = null;
    this.persistenceSystem?.dispose();
    this.persistenceSystem = null;
    this.prestigeSystem?.dispose();
    this.prestigeSystem = null;
    this.combatEngine?.dispose();
    this.combatEngine = null;
    this.automationSystem?.dispose();
    this.automationSystem = null;
    this.worldSystem?.dispose();
    this.worldSystem = null;
    this.characterSystem?.dispose();
    this.characterSystem = null;
    this.eventBus.removeAllListeners();
    Logger.info('GameManager shut down');
  }
}
