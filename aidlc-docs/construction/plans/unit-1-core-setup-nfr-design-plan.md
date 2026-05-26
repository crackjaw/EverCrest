# Unit 1 (Core Setup + Audio + Data) — NFR Design Plan

## Plan Overview

This plan defines the design patterns and logical components used to satisfy Unit 1's NFR Requirements. Most patterns are determined by the NFRs already locked in; a few open questions remain.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-design-patterns.md` — design patterns for resilience, performance, security
- [x] `logical-components.md` — internal helper components (error boundary, asset retry, debug overlay, etc.)

---

## NFR Design Questions

### Question 1 — Asset Loading Retry Strategy
What should happen if a JSON or audio file fails to load during PreloadScene?

A) No retry — fail immediately, show error screen with "Reload Page" button (simplest)
B) One retry with 1s delay — handles transient network blips; falls back to error screen if retry fails
C) Exponential backoff (3 attempts: 1s, 2s, 4s) — most resilient; longer perceived load on flaky connections
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 2 — Save Corruption Recovery UX
When save data fails integrity check or migration, what UX should the modal show?

A) Two buttons — `Reset to Fresh Character` (red, destructive) + `Export Broken Save` (neutral); player must choose
B) Three buttons — `Try Again` (re-attempt load) + `Reset` + `Export Broken` (most forgiving)
C) Auto-export then prompt — save is automatically downloaded; modal shows informational text with single `Reset to Continue` button
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 3 — Phaser Scene Error Boundary
When a Phaser scene throws during `create()` or `update()`, what should happen?

A) Global error handler catches it; full game halts with "Game Error" overlay + Reload button
B) Phaser scene boundary — only the failing scene is shut down; remaining scenes continue; player sees error toast
C) Auto-reload after 3s on critical scene errors; soft toast on non-critical scenes
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Performance Monitoring Overlay
Should there be a runtime FPS / memory / draw call overlay?

A) Hidden behind debug panel (Ctrl+Shift+D) only — no overhead in normal play
B) Always available via Settings toggle — FPS counter in corner if enabled
C) Auto-enabled when FPS drops below 30 for > 5s — informs player of perf issues; toggleable in settings
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Audio Cache Eviction
Lazy-loaded music tracks accumulate in memory. How should the cache be managed?

A) Keep-all — once loaded, music tracks remain in memory for the session (simplest; ~50 MB worst case for 5 tracks)
B) LRU eviction — evict least-recently-used track when total cached audio exceeds 30 MB
C) Adjacent-only — keep current zone music + tracks for any zone directly connected to current zone; evict others
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 6 — Logger Ring Buffer Eviction
The Logger ring buffer is fixed at 500 entries. How should overflow be handled?

A) FIFO drop — oldest entry dropped when buffer is full; standard ring buffer behavior
B) Severity-weighted — error/warn entries retained longer; debug/info entries evicted first
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Subresource Integrity for Google Fonts
The CSP allows Google Fonts. How should SRI hashes be managed (SECURITY-13)?

A) No SRI — Google Fonts URLs are dynamic CSS; SRI not practical (industry-standard approach for Google Fonts)
B) Self-host the fonts in `public/assets/fonts/` to eliminate the Google Fonts dependency and apply local hashing
C) Use a pinned font CSS file from Google with SRI hash; refresh quarterly
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Resource Disposal on Scene Transition
When transitioning between scenes (e.g., MainMenu → GameScene), what disposal pattern?

A) Phaser default — Phaser auto-disposes scene-local objects; no custom cleanup
B) Explicit dispose pattern — every Service has a `dispose()` method called on tear-down; ensures EventBus listeners are removed
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 9 — Settings Persistence Coupling
Where should settings (audio volume, UI scale, etc.) live in the save file?

A) Embedded in the main save (`SaveData.state.settings`) — settings travel with character; reset on save reset
B) Separate localStorage key (`evercrest_settings`) — settings persist across save resets; survives character delete
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 10 — Pre-PreloadScene Asset Loading
The PreloadScene needs a loading bar sprite that itself must load somewhere. Where?

A) Inline base64-encoded in JS bundle — no extra HTTP request; small bundle bloat
B) Loaded in BootScene with a minimal "Loading EverCrest..." text-only screen during the first ~100ms
C) CSS-only loading bar in `index.html` shown until Phaser starts; Phaser's loading bar takes over once available
D) Other (please describe after [Answer]: tag below)

[Answer]: B
