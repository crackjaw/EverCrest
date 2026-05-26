import type Phaser from 'phaser';
import type { DataManager } from '@/data/DataManager';
import { Logger } from '@/utils/Logger';

const AUDIO_BASE_PATH = './assets/audio/music/';

export class AudioCacheManager {
  private inFlight = new Map<string, Promise<void>>();
  private loadedZones = new Set<string>();
  private protectedTracks = new Set<string>();

  constructor(
    private readonly phaserLoader: Phaser.Loader.LoaderPlugin,
    private readonly phaserSound: Phaser.Sound.BaseSoundManager,
    private readonly dataManager: DataManager,
  ) {}

  isLoaded(zoneId: string): boolean {
    return this.loadedZones.has(zoneId);
  }

  protectTrack(trackKey: string): void {
    this.protectedTracks.add(trackKey);
  }

  releaseTrack(trackKey: string): void {
    this.protectedTracks.delete(trackKey);
  }

  async ensureLoaded(zoneId: string): Promise<void> {
    if (this.loadedZones.has(zoneId)) return;
    const existing = this.inFlight.get(zoneId);
    if (existing) return existing;

    const zone = this.dataManager.getZone(zoneId);
    if (!zone) {
      Logger.warn('Cannot load music for unknown zone', { zoneId });
      return;
    }

    const promise = new Promise<void>((resolve, reject) => {
      this.phaserLoader.audio(zone.musicAssetKey, `${AUDIO_BASE_PATH}${zone.musicAssetKey}.ogg`);
      this.phaserLoader.once(`filecomplete-audio-${zone.musicAssetKey}`, () => {
        this.loadedZones.add(zoneId);
        resolve();
      });
      this.phaserLoader.once('loaderror', (file: Phaser.Loader.File) => {
        if (file.key === zone.musicAssetKey) {
          reject(new Error(`Audio load failed: ${zone.musicAssetKey}`));
        }
      });
      this.phaserLoader.start();
    }).finally(() => this.inFlight.delete(zoneId));

    this.inFlight.set(zoneId, promise);
    return promise;
  }

  prefetchAdjacent(currentZoneId: string): void {
    const zone = this.dataManager.getZone(currentZoneId);
    if (!zone) return;
    zone.connections.forEach((conn) => {
      void this.ensureLoaded(conn.toZoneId).catch((err) =>
        Logger.warn('Prefetch failed', { zoneId: conn.toZoneId, error: String(err) }),
      );
    });
  }

  evictNonAdjacent(currentZoneId: string): void {
    const zone = this.dataManager.getZone(currentZoneId);
    if (!zone) return;
    const allowed = new Set<string>([currentZoneId, ...zone.connections.map((c) => c.toZoneId)]);

    [...this.loadedZones].forEach((cachedZoneId) => {
      if (allowed.has(cachedZoneId)) return;
      const cachedZone = this.dataManager.getZone(cachedZoneId);
      if (!cachedZone) return;
      if (this.protectedTracks.has(cachedZone.musicAssetKey)) return;
      this.phaserSound.removeByKey(cachedZone.musicAssetKey);
      this.loadedZones.delete(cachedZoneId);
      Logger.debug('Evicted music track', { zoneId: cachedZoneId });
    });
  }

  getCachedZoneIds(): string[] {
    return [...this.loadedZones];
  }
}
