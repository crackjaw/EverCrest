# Unit 1 — NFR Design Patterns

## Resilience Patterns

### Pattern R-01: Exponential Backoff Asset Retry (Q1 — Option C)
Failed asset loads are retried up to 3 times with delays 1s, 2s, 4s.

**Implementation**:
```
class AssetRetryWrapper {
  loadAsset(loader, key, path):
    attempt = 0
    delays = [0, 1000, 2000, 4000]  // first attempt is immediate
    while attempt < 4:
      try:
        await delay(delays[attempt])
        await loader.load(key, path)
        return success
      catch (e):
        attempt++
        Logger.warn('Asset load failed, retrying', { key, path, attempt, error: e })
    Logger.error('Asset load failed after all retries', { key, path })
    throw new CriticalAssetLoadError(key)
}
```

**Where applied**: All JSON data files and audio files in PreloadScene; lazy-loaded zone music in AudioManager
**Loading bar behavior**: Bar stops advancing during retry; resumes after success or fails to error screen after final retry
**Fallback**: Critical asset load failure → `CriticalAssetLoadError` → global error handler → "Game Error" overlay with Reload button

### Pattern R-02: Global Error Boundary (Q3 — Option A)
Any unhandled error halts the entire game cleanly.

**Implementation**:
```
window.addEventListener('error', (event) => {
  GameErrorOverlay.show({
    message: 'An unexpected error occurred.',
    diagnostics: { error: event.error?.message, stack: event.error?.stack },
    actions: [{ label: 'Reload Page', onClick: () => location.reload() }]
  })
  Logger.error('Unhandled error', { error: event.error })
  pausePhaserGame()  // halts all scene update() loops
  event.preventDefault()
})

window.addEventListener('unhandledrejection', (event) => {
  // same handling as above for promise rejections
})

phaserGame.events.on('error', (scene, error) => {
  // Phaser scene-level errors also funnel into the global overlay
})
```

**Rationale**: For a single-player game with persistent localStorage, "fail closed, prompt reload" is safer than attempting partial recovery in inconsistent state.

### Pattern R-03: Save Corruption Recovery Modal (Q2 — Option B)
Three-button recovery prompt: Try Again / Reset / Export Broken.

**Modal Flow**:
```
SaveCorruptionModal({ corruptionReason, rawSaveData }):
  [Try Again]
    → close modal; call PersistenceSystem.load() again
    → if still corrupted: same modal reopens
    → (covers transient localStorage read issues)

  [Reset to Fresh Character]
    → red destructive style; confirmation step ("Are you sure? All progress lost.")
    → on confirm: localStorage.removeItem(SAVE_KEY); reload to MainMenu

  [Export Broken Save]
    → download raw save JSON as 'evercrest_save_broken_{timestamp}.json'
    → modal remains open (player can also Reset or Try Again after export)
```

**Display**: Modal blocks game; cannot dismiss via Escape or click-outside.
**Logging**: All three button clicks logged to ring buffer with corruption reason.

### Pattern R-04: Explicit Dispose Pattern (Q8 — Option B)
Every Service implements `IDisposable`; scene transitions call `dispose()` explicitly.

```
interface IDisposable {
  dispose(): void
}

class AudioManager implements IDisposable {
  private eventBusUnsubs: (() => void)[] = []

  constructor(...) {
    this.eventBusUnsubs.push(eventBus.on(COMBAT_HIT, this.onHit))
    this.eventBusUnsubs.push(eventBus.on(ZONE_CHANGED, this.onZoneChanged))
  }

  dispose(): void {
    this.eventBusUnsubs.forEach(unsub => unsub())
    this.stopMusic(0)
    this.phaserSound.removeAll()
  }
}

// In GameManager.shutdown():
this.audioManager?.dispose()
this.uiManager?.dispose()
// (Pure services owned by GameManager don't need dispose since they're long-lived)
```

**Why explicit**: EventBus subscriptions must be unsubscribed or they leak across scene boundaries; Phaser's default cleanup does NOT remove our custom EventBus listeners.

---

## Performance Patterns

### Pattern P-01: Lazy Audio Loading with Adjacent-Only Cache (Q5 — Option C)
Music tracks loaded on-demand; cache scoped to zones adjacent to current.

**Cache Policy**:
```
AudioManager.getCachedZones(): Set<zoneId>
  // The current zone + every zone in current.connections
  current = worldState.activeZoneId
  zoneDef = dataManager.getZone(current)
  adjacent = zoneDef.connections.map(c => c.toZoneId)
  return new Set([current, ...adjacent])

onZoneChanged(newZoneId):
  cached = getCachedZones()  // computed AFTER newZoneId is set
  for each loaded track:
    if track.zoneId not in cached:
      unloadTrack(track.zoneId)
  if newZoneId music not loaded:
    awaitLoad(newZoneId)
  for each adjacent zone whose music isn't loaded:
    prefetchLoad(adjacent.zoneId)  // background, non-blocking
```

**Edge cases**:
- During cross-fade, both old and new tracks remain in cache regardless of adjacency (eviction deferred until cross-fade completes)
- If adjacent zone music fails to load: silent failure; log warning; the player will experience a load pause if they actually travel there

**Memory ceiling**: Worst case ~12 MB (current zone + 4 adjacent zones × ~2.5 MB per track) — well within browser audio memory budgets.

### Pattern P-02: FPS Monitoring via Settings Toggle (Q4 — Option B)
Phaser's FPS counter exposed via Settings panel toggle; rendered as DOM overlay.

```
FPSCounter (DOM)
  display: settings.display.showFPSCounter ? 'block' : 'none'
  position: fixed; top-right corner; ignores pointer events
  content: `FPS: ${Math.round(phaserGame.loop.actualFps)}`
  refresh: every 500ms (rAF-driven debouncing)
```

**Performance cost when disabled**: Zero — component not mounted in DOM if setting is off.

### Pattern P-03: Critical Path Loading (Q10 — Option B)
BootScene shows minimal text-only "Loading EverCrest..." while loading the PreloadScene's assets.

```
BootScene.preload(): (no assets — only renders text)
BootScene.create():
  add.text(centerX, centerY, 'Loading EverCrest...', { font: 'sans-serif', color: '#d4a017' })
  // start loading the bar sprites for PreloadScene
  this.load.image('loading_bar_bg', 'assets/ui/loading_bar_bg.png')
  this.load.image('loading_bar_fill', 'assets/ui/loading_bar_fill.png')
  this.load.start()
  this.load.once('complete', () => this.scene.start('PreloadScene'))
```

**Why not Option A (base64 inline)**: bloats the initial JS bundle; player still sees a blank page until JS parses
**Why not Option C (CSS loading bar)**: extra coordination between HTML and Phaser; more code paths to maintain

### Pattern P-04: Code Splitting
Phaser library is split into its own chunk by Vite's `manualChunks` config (see tech-stack-decisions.md). Game code is a separate chunk, allowing players to cache Phaser across deploys.

```
dist/
  assets/
    phaser-{hash}.js        ~1 MB gzipped — rarely changes (only on Phaser bump)
    main-{hash}.js          ~300 KB gzipped — game code, changes per release
    style-{hash}.css        ~30 KB gzipped — EQ chrome styles
```

### Pattern P-05: Data Validation at Boot Only
JSON validation happens once in `DataManager.initialize()` during PreloadScene. After that, data is read by ID without re-validation. No per-tick validation overhead.

---

## Security Patterns

### Pattern S-01: Defense in Depth — CSP + DOM Sanitization
- CSP headers block external content (SECURITY-04)
- All dynamic DOM text uses `textContent` (never `innerHTML`); enforced by ESLint rule
- All user-generated content (character names, save imports) sanitized at input boundary (SECURITY-05)

### Pattern S-02: Save Integrity via Checksum (SECURITY-13)
```
ChecksumUtil.computeSHA256(text: string): Promise<string>
  encoder = new TextEncoder()
  buffer = await crypto.subtle.digest('SHA-256', encoder.encode(text))
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')

PersistenceSystem.save():
  serialized = JSON.stringify(gameState.toJSON())
  checksum = await ChecksumUtil.computeSHA256(serialized)
  envelope = { saveVersion, ..., checksum, state: serialized }
  localStorage.setItem(SAVE_KEY, JSON.stringify(envelope))
```

### Pattern S-03: Settings Separate from Save (Q9 — Option B)
**Decision (refines functional design)**: Settings persist in a separate localStorage key, NOT inside the main save.

```
SAVE_KEY     = 'evercrest_save'
SETTINGS_KEY = 'evercrest_settings'

GameState.settings is loaded from SETTINGS_KEY at game start (independent of character save)
On Reset Character: SAVE_KEY removed; SETTINGS_KEY preserved
On Settings change: SettingsManager writes immediately to SETTINGS_KEY (no auto-save dependency)
```

**Update to domain-entities.md**: `SerializedGameState.settings` is removed; settings managed by a new `SettingsManager` component (see logical-components.md).

### Pattern S-04: No SRI on Google Fonts (Q7 — Option A, Documented Trade-off)
Google Fonts CSS endpoints serve dynamic content; SRI hashes would invalidate on Google updates. We accept the small XSS surface here because:
- CSP `style-src` allows only `'self'` and `fonts.googleapis.com` — restricted origin
- No user-controlled URLs ever feed into font/style sources
- If Google Fonts is compromised, the broader internet has bigger problems

**Migration path**: If future hardening warrants, self-host the two fonts (`Press Start 2P`, `IM Fell DW Pica`) from `public/assets/fonts/`. Add SRI hashes at that point.

### Pattern S-05: Generic Error Messages (SECURITY-09)
The GameErrorOverlay shows only:
- "An unexpected error occurred."
- A Reload button
- (Optional) a "Copy Diagnostics" button that copies the Logger ring buffer to clipboard for bug reports

Stack traces, source paths, and internal symbol names are NEVER shown in user-facing UI.

---

## Logging Patterns

### Pattern L-01: Structured Logger with FIFO Ring Buffer (Q6 — Option A)
```
class Logger {
  private static buffer: LogEntry[] = []
  private static BUFFER_SIZE = 500

  static log(level: LogLevel, message: string, context?: object): void {
    const entry = { timestamp: new Date().toISOString(), level, message, context }
    Logger.buffer.push(entry)
    if (Logger.buffer.length > Logger.BUFFER_SIZE) {
      Logger.buffer.shift()  // FIFO eviction
    }
    Logger.emitToConsole(entry)
  }

  static debug = import.meta.env.DEV ? (...args) => Logger.log('debug', ...args) : noop
  static info  = (msg, ctx?) => Logger.log('info', msg, ctx)
  static warn  = (msg, ctx?) => Logger.log('warn', msg, ctx)
  static error = (msg, ctx?) => Logger.log('error', msg, ctx)

  static getRecentLogs(): LogEntry[] { return [...Logger.buffer] }
  static exportLogs(): string { return JSON.stringify(Logger.buffer, null, 2) }
}
```

**FIFO rationale**: Simple, predictable, no priority logic needed. If error volume becomes problematic, escalate to severity-weighted in v1.1.

---

## Resource Management Patterns

### Pattern RM-01: Service Lifecycle
- **Long-lived services** (created in `GameManager.initialize()`): GameState, EventBus, DataManager, CharacterSystem, WorldSystem, CombatEngine, AutomationSystem, PrestigeSystem, PersistenceSystem
  - Live for entire app session; no dispose needed unless app fully shuts down
- **Scene-scoped services** (created in `GameScene.create()`): AudioManager, UIManager
  - Implement `IDisposable`; disposed on `GameScene.shutdown()` (e.g., return to MainMenu)

### Pattern RM-02: EventBus Subscription Tracking
Every service maintains an array of unsubscribe functions returned from `eventBus.on()`. `dispose()` iterates and calls each.

```
class Service implements IDisposable {
  protected unsubs: (() => void)[] = []

  protected subscribe(event, handler): void {
    const unsub = this.eventBus.on(event, handler)
    this.unsubs.push(unsub)
  }

  dispose(): void {
    this.unsubs.forEach(u => u())
    this.unsubs = []
  }
}
```

---

## Pattern Summary

| Pattern ID | Concern | Decision |
|---|---|---|
| R-01 | Asset retry | Exponential backoff 3 attempts |
| R-02 | Error boundary | Global halt with Reload overlay |
| R-03 | Save corruption | 3-button modal (Try / Reset / Export) |
| R-04 | Resource disposal | Explicit `IDisposable` pattern |
| P-01 | Audio caching | Adjacent-only LRU |
| P-02 | FPS monitoring | Settings toggle, DOM overlay |
| P-03 | Critical path loading | BootScene text → PreloadScene bar |
| P-04 | Code splitting | Phaser separate chunk |
| P-05 | Data validation | Boot-time only |
| S-01 | XSS defense | CSP + textContent only |
| S-02 | Save integrity | SHA-256 checksum |
| S-03 | Settings storage | Separate localStorage key (deviates from initial save schema) |
| S-04 | Font SRI | None on Google Fonts (documented trade-off) |
| S-05 | Error messages | Generic user-facing strings |
| L-01 | Logging | Structured + FIFO 500-entry ring buffer |
| RM-01 | Service lifecycle | Long-lived vs scene-scoped distinction |
| RM-02 | Subscription tracking | Array of unsubscribe callbacks |
