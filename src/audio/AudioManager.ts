import type Phaser from 'phaser';
import type { DataManager } from '@/data/DataManager';
import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import { ServiceBase } from '@/core/ServiceBase';
import type { GameState } from '@/core/GameState';
import { Logger } from '@/utils/Logger';
import { AudioCacheManager } from './AudioCacheManager';

const CROSSFADE_MS = 2000;
const SFX_RATE_LIMIT_MS = 50;

export enum SFXId {
  MELEE_HIT = 'sfx_melee_hit',
  MELEE_MISS = 'sfx_melee_miss',
  SPELL_CAST = 'sfx_spell_cast',
  LEVEL_UP = 'sfx_level_up',
  DEATH = 'sfx_death',
  ITEM_EQUIP = 'sfx_item_equip',
  UI_CLICK = 'sfx_ui_click',
  LOOT_DROP = 'sfx_loot_drop',
}

interface MusicChannel {
  key: string | null;
  sound: Phaser.Sound.BaseSound | null;
}

export class AudioManager extends ServiceBase {
  private channelA: MusicChannel = { key: null, sound: null };
  private channelB: MusicChannel = { key: null, sound: null };
  private activeChannel: 'A' | 'B' = 'A';
  private currentTrackKey: string | null = null;
  private lastSFXTime = new Map<SFXId, number>();
  private cache: AudioCacheManager;

  constructor(
    eventBus: EventBus,
    private readonly state: GameState,
    private readonly phaserSound: Phaser.Sound.BaseSoundManager,
    private readonly phaserLoader: Phaser.Loader.LoaderPlugin,
    dataManager: DataManager,
  ) {
    super(eventBus);
    this.cache = new AudioCacheManager(phaserLoader, phaserSound, dataManager);

    this.subscribe(GameEvent.COMBAT_HIT, () => this.playSFX(SFXId.MELEE_HIT));
    this.subscribe(GameEvent.COMBAT_MISS, () => this.playSFX(SFXId.MELEE_MISS));
    this.subscribe(GameEvent.COMBAT_SPELL, () => this.playSFX(SFXId.SPELL_CAST));
    this.subscribe(GameEvent.LEVEL_UP, () => this.playSFX(SFXId.LEVEL_UP));
    this.subscribe(GameEvent.COMBAT_PLAYER_DIED, () => this.playSFX(SFXId.DEATH));
    this.subscribe(GameEvent.ITEM_LOOTED, () => this.playSFX(SFXId.LOOT_DROP));
    this.subscribe(GameEvent.ZONE_CHANGED, (payload) => {
      void this.playZoneMusic(payload.toZoneId);
    });
  }

  async playZoneMusic(zoneId: string): Promise<void> {
    try {
      await this.cache.ensureLoaded(zoneId);
    } catch (err) {
      Logger.warn('Could not load zone music', { zoneId, error: String(err) });
      return;
    }

    const zone = this.findZoneDef(zoneId);
    if (!zone) return;
    const newTrackKey = zone.musicAssetKey;
    if (newTrackKey === this.currentTrackKey) return;

    if (this.state.settings.audio.masterMute || this.state.settings.audio.musicVolume === 0) {
      this.currentTrackKey = newTrackKey;
      return;
    }

    const fromChannel = this.activeChannel === 'A' ? this.channelA : this.channelB;
    const toChannel = this.activeChannel === 'A' ? this.channelB : this.channelA;

    this.cache.protectTrack(newTrackKey);

    if (fromChannel.sound) {
      this.crossfade(fromChannel.sound, this.state.settings.audio.musicVolume, 0, CROSSFADE_MS, () => {
        fromChannel.sound?.stop();
        fromChannel.sound = null;
        fromChannel.key = null;
        const previousKey = this.currentTrackKey;
        if (previousKey && previousKey !== newTrackKey) {
          this.cache.releaseTrack(previousKey);
        }
        this.cache.evictNonAdjacent(zoneId);
      });
    }

    const newSound = this.phaserSound.add(newTrackKey, {
      loop: true,
      volume: 0,
    });
    newSound.play();
    toChannel.sound = newSound;
    toChannel.key = newTrackKey;
    this.crossfade(newSound, 0, this.state.settings.audio.musicVolume, CROSSFADE_MS);

    this.activeChannel = this.activeChannel === 'A' ? 'B' : 'A';
    this.currentTrackKey = newTrackKey;
    this.cache.prefetchAdjacent(zoneId);
  }

  stopMusic(fadeDuration = CROSSFADE_MS): void {
    const active = this.activeChannel === 'A' ? this.channelA : this.channelB;
    if (!active.sound) return;
    this.crossfade(active.sound, this.state.settings.audio.musicVolume, 0, fadeDuration, () => {
      active.sound?.stop();
      active.sound = null;
      active.key = null;
      this.currentTrackKey = null;
    });
  }

  playSFX(sfxId: SFXId): void {
    if (this.state.settings.audio.masterMute) return;
    if (this.state.settings.audio.sfxVolume === 0) return;
    const now = Date.now();
    const last = this.lastSFXTime.get(sfxId) ?? 0;
    if (now - last < SFX_RATE_LIMIT_MS) return;
    this.lastSFXTime.set(sfxId, now);
    try {
      this.phaserSound.play(sfxId, { volume: this.state.settings.audio.sfxVolume });
    } catch (err) {
      Logger.warn('SFX play failed', { sfxId, error: String(err) });
    }
  }

  applySettings(): void {
    const target = this.state.settings.audio.masterMute ? 0 : this.state.settings.audio.musicVolume;
    const active = this.activeChannel === 'A' ? this.channelA : this.channelB;
    if (active.sound && 'setVolume' in active.sound) {
      (active.sound as Phaser.Sound.WebAudioSound).setVolume(target);
    }
  }

  protected override onDispose(): void {
    this.channelA.sound?.stop();
    this.channelB.sound?.stop();
    this.phaserSound.removeAll();
  }

  private crossfade(
    sound: Phaser.Sound.BaseSound,
    from: number,
    to: number,
    duration: number,
    onComplete?: () => void,
  ): void {
    const webSound = sound as Phaser.Sound.WebAudioSound;
    const startTime = Date.now();
    webSound.setVolume(from);
    const step = (): void => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      webSound.setVolume(from + (to - from) * t);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        onComplete?.();
      }
    };
    requestAnimationFrame(step);
  }

  private findZoneDef(zoneId: string): { musicAssetKey: string } | undefined {
    // Indirection via cache; cache holds a reference to DataManager
    const cached = (this.cache as unknown as { dataManager: DataManager }).dataManager;
    return cached?.getZone(zoneId);
  }
}
