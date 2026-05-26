# Unit 1 — Logical Components

This document defines internal helper components introduced by the NFR Design layer. These are in addition to the domain components in `components.md`.

---

## Component: AssetRetryWrapper

**Purpose**: Wraps Phaser's loader to add exponential backoff retry logic (Pattern R-01).

**Location**: `src/utils/AssetRetryWrapper.ts`

**API**:
```typescript
class AssetRetryWrapper {
  constructor(
    private phaserLoader: Phaser.Loader.LoaderPlugin,
    private logger: Logger,
  ) {}

  async loadWithRetry(loadFn: () => void, assetKey: string): Promise<void>
  // Throws CriticalAssetLoadError if all retries fail
}

class CriticalAssetLoadError extends Error {
  constructor(public readonly assetKey: string) {
    super(`Failed to load critical asset: ${assetKey}`);
  }
}
```

**Used by**: `PreloadScene`, `AudioManager` (for lazy-loaded zone music)

---

## Component: GameErrorOverlay

**Purpose**: Full-screen modal shown when the global error boundary triggers (Pattern R-02).

**Location**: `src/ui/overlays/GameErrorOverlay.ts`

**API**:
```typescript
class GameErrorOverlay {
  static show(options: {
    message: string;                      // user-facing generic message
    diagnostics?: object;                 // logged to ring buffer, NOT shown to user
    actions: Array<{ label: string; onClick: () => void }>;
  }): void

  static hide(): void
}
```

**DOM structure**: Inserted directly into `<body>` (outside any scene); high z-index; blocks pointer events.

**Default actions**: `[{ label: 'Reload Page', onClick: () => location.reload() }, { label: 'Copy Diagnostics', onClick: copyLogsToClipboard }]`

---

## Component: SaveCorruptionModal

**Purpose**: 3-button recovery prompt for save load failures (Pattern R-03).

**Location**: `src/ui/overlays/SaveCorruptionModal.ts`

**API**:
```typescript
class SaveCorruptionModal {
  static show(options: {
    reason: 'integrity_check_failed' | 'migration_failed' | 'json_parse_error' | 'future_version';
    rawSaveData: string;                  // for export
    onTryAgain: () => void;
    onReset: () => void;
    onExport: () => void;
  }): void
}
```

**Behavior**:
- `Try Again` button: calls `onTryAgain` callback (PersistenceSystem.load() again)
- `Reset` button: shows confirmation step → on confirm, calls `onReset`
- `Export Broken Save` button: triggers download via Blob + ObjectURL; modal stays open

**Reason copy**:
- `integrity_check_failed` → "Save data could not be verified."
- `migration_failed` → "Your save is from an older version and could not be updated automatically."
- `json_parse_error` → "Save data is corrupted."
- `future_version` → "This save is from a newer version of EverCrest."

---

## Component: SettingsManager

**Purpose**: Manages settings storage separately from main save (Pattern S-03).

**Location**: `src/utils/SettingsManager.ts`

**Why separate from PersistenceSystem**: Settings should survive character delete and version migrations. SettingsManager has its own minimal versioning.

**API**:
```typescript
class SettingsManager {
  private static readonly SETTINGS_KEY = 'evercrest_settings';

  load(): SettingsState                  // returns defaults if no saved settings
  save(settings: SettingsState): void
  reset(): void                          // clear settings to defaults
  apply(settings: SettingsState): void   // notifies AudioManager + UIManager + FPSCounter
}
```

**Storage shape**:
```json
{
  "settingsVersion": 1,
  "settings": {
    "audio": { "masterMute": false, "musicVolume": 0.8, "sfxVolume": 1.0 },
    "display": { "crtScanlineOverlay": true, "uiScale": 1.0, "fontSize": "medium", "showFPSCounter": false },
    "accessibility": { "highContrastMode": false, "reducedMotion": false }
  }
}
```

**Defaults**: Used when SETTINGS_KEY is missing or schema validation fails.

**Integration with GameState**: `GameState.settings` is populated from `SettingsManager.load()` at startup; mutations write through `SettingsManager.save()` then update `GameState.settings`.

---

## Component: FPSCounter

**Purpose**: Optional FPS overlay enabled via settings toggle (Pattern P-02).

**Location**: `src/ui/overlays/FPSCounter.ts`

**API**:
```typescript
class FPSCounter implements IDisposable {
  constructor(
    private phaserGame: Phaser.Game,
    private settings: SettingsState,
  )

  setVisible(visible: boolean): void
  dispose(): void
}
```

**Rendering**:
- DOM `<div id="fps-counter">` with fixed top-right positioning
- Updates every 500ms via `setInterval`
- Reads `phaserGame.loop.actualFps` (rounds to integer)
- CSS: pixel font, amber color, 50% black background with 4px padding

**Visibility controlled by**:
- `settings.display.showFPSCounter === true`
- Reacts to settings changes via `SettingsManager.apply()`

---

## Component: DebugPanel

**Purpose**: Hidden debug overlay invoked by Ctrl+Shift+D (NFR-U1-SEC-04).

**Location**: `src/ui/overlays/DebugPanel.ts`

**API**:
```typescript
class DebugPanel implements IDisposable {
  static toggle(): void                  // shows/hides
  static show(): void
  static hide(): void

  dispose(): void                        // removes hotkey listener
}
```

**Contents** (vertically stacked sections):
1. **Logger ring buffer** — scrollable table of last 500 log entries, filterable by level
2. **Performance metrics** — current FPS, draw calls, memory (if `performance.memory` available)
3. **Game state inspector** — JSON-tree view of `GameState`
4. **Cache stats** — DataManager entry counts, AudioManager cached zones
5. **Action buttons** — Copy logs to clipboard, Export logs as JSON, Force save, Force reload

**Hotkey wiring**:
```typescript
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'D') {
    e.preventDefault();
    DebugPanel.toggle();
  }
});
```

**Production behavior**: Component is included in the production bundle but only mounts to DOM on hotkey activation. Bundle size impact: ~15 KB.

---

## Component: ServiceBase

**Purpose**: Base class providing `IDisposable` and EventBus subscription tracking (Pattern RM-02).

**Location**: `src/core/ServiceBase.ts`

**API**:
```typescript
interface IDisposable {
  dispose(): void;
}

abstract class ServiceBase implements IDisposable {
  protected unsubs: (() => void)[] = [];

  protected constructor(protected eventBus: EventBus) {}

  protected subscribe<K extends keyof GameEventMap>(
    event: K,
    handler: (payload: GameEventMap[K]) => void,
  ): void {
    const unsub = this.eventBus.on(event, handler);
    this.unsubs.push(unsub);
  }

  dispose(): void {
    this.unsubs.forEach((unsub) => unsub());
    this.unsubs = [];
    this.onDispose?.();
  }

  protected onDispose?(): void;  // optional override for additional cleanup
}
```

**Used by**: `AudioManager`, `UIManager`, all UI Panels (Unit 5), and any scene-scoped service.

**Long-lived services** (CharacterSystem, WorldSystem, etc.) extend `ServiceBase` for consistency but their `dispose()` is only called on full app shutdown.

---

## Component: AudioCacheManager

**Purpose**: Implements the adjacent-only audio cache policy (Pattern P-01).

**Location**: `src/audio/AudioCacheManager.ts`

**Why separate from AudioManager**: Cache policy is testable independently; AudioManager handles playback only.

**API**:
```typescript
class AudioCacheManager {
  constructor(
    private phaserLoader: Phaser.Loader.LoaderPlugin,
    private phaserSound: Phaser.Sound.BaseSoundManager,
    private dataManager: DataManager,
    private logger: Logger,
  )

  async ensureLoaded(zoneId: string): Promise<void>
  async prefetchAdjacent(currentZoneId: string): Promise<void>  // fire-and-forget
  evictNonAdjacent(currentZoneId: string): void
  isLoaded(zoneId: string): boolean
  getCachedZoneIds(): string[]
}
```

**Eviction logic**:
```
evictNonAdjacent(currentZoneId):
  cached = getCachedZoneIds()
  zone = dataManager.getZone(currentZoneId)
  protected = new Set([currentZoneId, ...zone.connections.map(c => c.toZoneId)])

  for zoneId in cached:
    if not protected.has(zoneId) and not currentlyPlaying(zoneId):
      const trackKey = dataManager.getZone(zoneId).musicAssetKey
      phaserSound.remove(trackKey)
      phaserLoader.cacheManager.audio.remove(trackKey)
      logger.debug('Evicted music track', { zoneId, trackKey })
```

**Cross-fade safety**: If cross-fade is active, the outgoing track is exempt from eviction until fade-out completes.

---

## Component: Logger

**Purpose**: Structured client-side logger with FIFO ring buffer (Pattern L-01).

**Location**: `src/utils/Logger.ts`

Already designed in business-rules.md. Implementation follows that spec exactly.

---

## Component: ChecksumUtil

**Purpose**: SHA-256 hashing wrapper around `crypto.subtle` (Pattern S-02).

**Location**: `src/utils/ChecksumUtil.ts`

**API**:
```typescript
class ChecksumUtil {
  static async computeSHA256(text: string): Promise<string>  // returns hex string
  static async verify(text: string, expectedHash: string): Promise<boolean>
}
```

**Implementation**: Pure browser API; no third-party dependency.

---

## Component: i18n

**Purpose**: Wrap `i18next` initialization and provide typed `t()` function (NFR-U1-I18N-01).

**Location**: `src/i18n/i18n.ts`

**API**:
```typescript
async function initI18n(): Promise<void>  // called in BootScene before PreloadScene

function t(key: string, params?: Record<string, unknown>): string
```

**Locale loading**:
- `navigator.language` matched against available locales
- Default fallback: `en-US`
- v1.0 ships only `en-US`; future locales added by dropping `locales/{locale}/ui.json` and `locales/{locale}/game-data.json`

**Game data note**: Mob/item/spell names use a special key pattern (`mob_name.goblin_warrior_blackburrow`) defined in `game-data.json`; `DataManager` calls `t()` when returning entities for UI display.

---

## Component: index.html (Bootstrap HTML)

**Purpose**: Top-level HTML wrapper before Phaser starts.

**Location**: `index.html` (Vite entry point)

**Contents**:
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no" />
  <title>EverCrest</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=IM+Fell+DW+Pica:ital@0;1&display=swap" rel="stylesheet" />
  <!-- CSP fallback via meta — note: HSTS/Frame-Options require server headers -->
  <meta http-equiv="Content-Security-Policy" content="..." />
  <link rel="stylesheet" href="/src/styles/theme.css" />
</head>
<body>
  <div id="game-container"></div>
  <noscript>EverCrest requires JavaScript. Please enable it to play.</noscript>
  <script type="module" src="/src/boot/main.ts"></script>
</body>
</html>
```

---

## Component Inventory (Unit 1 — Full List)

### Domain components (from application-design.md):
- GameManager, GameState, EventBus, DataManager, AudioManager, Logger, ChecksumUtil, SaveMigrator (stub)

### Phaser scenes:
- BootScene, PreloadScene, MainMenuScene

### NFR Design layer additions (this document):
- ServiceBase
- AssetRetryWrapper
- GameErrorOverlay
- SaveCorruptionModal
- SettingsManager
- AudioCacheManager
- FPSCounter
- DebugPanel
- i18n module
- CharacterCreatorOverlay (frontend-components.md)

### Static files:
- `index.html`, `public/_headers`, `public/data/*.json`, `public/assets/`
