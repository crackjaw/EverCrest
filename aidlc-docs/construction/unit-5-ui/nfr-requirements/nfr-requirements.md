# Unit 5 — NFR Requirements

## Inherited from Units 1-4

All earlier NFRs apply: TypeScript strict, 60% coverage, fast-check PBT, ESLint, OGG audio, Itch.io hosting, debounced auto-save, security headers + meta CSP.

---

## Performance Requirements

### NFR-U5-PERF-01: Drag/Resize Frame Rate (Q1 = A)
Panel drag and resize MUST maintain **60 FPS** during the interaction. Per-frame budget for `onMouseMove` handler: < 4ms.

**Implementation**:
- Use `transform: translate(...)` instead of `left/top` during drag (GPU-accelerated)
- Avoid layout thrashing: read all positions before writing
- Defer DOM measurements (`getBoundingClientRect`) outside the move loop where possible

**Measured via**: manual smoke test + Phaser's `actualFps` in DebugPanel while dragging.

### NFR-U5-PERF-02: Panel Render Strategy (Q2 = C, Q3 = C)
- **Most panels**: full `innerHTML` wipe + rebuild on subscribed event (Rule UI-12). Render budget: < 5ms per panel.
- **CombatLogPanel**: maintains 1000-entry FIFO in memory but renders **only the last 200** in DOM. New messages append; oldest visible drops off. Auto-scrolls to bottom on new message (unless user has scrolled up).

**Combat log render budget**: < 8ms p99 even when rapidly logging during a 5-second combat burst.

### NFR-U5-PERF-03: Concurrent Renders (Q9 = A)
Panels render **synchronously** in EventBus subscription order. Total render budget per "fan-out" event (e.g., LEVEL_UP triggering 3 panels): < 16ms (one frame).

If profiling later shows this is too slow, batch via `requestAnimationFrame` (Pattern B from Q9) — but YAGNI for v1.0.

---

## Save Triggers (Q4 = A)

### NFR-U5-PERS-01: UI Save Triggers
UIManager emits `SAVE_REQUESTED` (debounced 2s by Unit 6) on:
- Drag-end (mouseup/touchend after dragging)
- Resize-end (mouseup/touchend after resizing)
- Panel visibility toggle (show/hide/minimize)
- Reset Layout action

NOT triggering save:
- Combat log filter toggles (Q4 = A excludes these; filters live in memory; persisted on next save trigger)
- Inventory container selection
- Spell book scroll position

---

## Architecture Refinements

### NFR-U5-ARCH-01: Touch Input Support (Q5 = A)
Panel drag/resize handles support both mouse and touch events. Unified pointer logic uses Pointer Events API (`pointerdown`/`pointermove`/`pointerup`) which transparently covers both input modes.

```typescript
// Use pointer events instead of mouse events:
titleBar.addEventListener('pointerdown', onPointerDown);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
```

### NFR-U5-ARCH-02: Combat Log Truncation (Q3 = C)
`CombatLogModel` keeps the full 1000-entry ring. `CombatLogPanel.render()` only renders the most recent 200 (after filter). Filter changes trigger a re-render of the current 200-message window.

If the player wants older messages: a future "Show More" button (post-v1.0) loads earlier batches.

### NFR-U5-ARCH-03: Reset Layout (Q8 = A)
`UIManager.resetLayout()`:
- Replaces all panel layouts with `DEFAULT_PANEL_LAYOUTS`
- Restores `DEFAULT_PANEL_VISIBILITY`
- Re-renders all panels at their new positions
- **Preserves** `combatLogFilters` and `selectedInventoryContainerIndex` (filters survive layout reset)

### NFR-U5-ARCH-04: Death Modal Migration
The temporary `SHOW_DEATH_MODAL` subscriber in `main.ts` (Unit 4) is **removed** in Unit 5 code generation. UIManager subscribes to the same event during `initialize()`.

---

## Testing Requirements

### NFR-U5-TEST-01: Testing Strategy (Q6 = B)
- **Unit tests** (Vitest + jsdom): panel construction, render output, click handlers, filter logic, helper functions
- **Integration tests** (Vitest + Testing Library): UIManager + panel interactions; simulate user clicks/drag via Testing Library
- **E2E tests** (Playwright): full drag/resize flows that need real browser layout; runs in CI on Chromium

```
tests/
  unit/systems/ui/          (Vitest + jsdom)
  e2e/                       (Playwright)
```

Playwright is a **new dev dependency** in Unit 5 (see tech-stack-decisions.md).

### NFR-U5-TEST-02: Coverage
60% line coverage still enforced. Unit 5 source under `src/ui/` is now included in coverage (previously excluded — see vitest.config.ts update).

### NFR-U5-TEST-03: PBT Properties
| Component | Property | numRuns |
|---|---|---|
| `clampPanelPosition` | always returns coords where title bar is visible | 100 |
| `calculateConColor` | monotonic in (mobLevel - playerLevel) | 100 |
| `CombatLogModel` | size ≤ 1000 after N pushes | 100 |
| `shouldShowMessage` | filter on always returns true; filter off returns false | 100 |
| `mapToMinimapCoords` | (x, y) → mini-map → back ≈ identity within tolerance | 100 |

---

## Observability

### NFR-U5-OBS-01: Logging Verbosity (Q7 = A)
- Routine renders → `Logger.debug` (stripped in production)
- Drag start/end → `Logger.debug`
- Resize start/end → `Logger.debug`
- Visibility toggle (show/hide/minimize) → `Logger.info` (low-frequency, useful for bug reports)
- Reset Layout → `Logger.info`
- Death modal show/hide → `Logger.info`

---

## Accessibility (Q10 = A)

### NFR-U5-A11Y-01: WCAG 2.1 AA Compliance
All Unit 5 UI must meet WCAG 2.1 AA:
- Text contrast ≥ 4.5:1 for normal text, ≥ 3:1 for large text (verified per Unit 1 theme tokens)
- All interactive elements keyboard-reachable via Tab
- Focus rings visible on all buttons, slots, and panel controls
- ARIA labels on all icon-only buttons (e.g., panel minimize/close)
- `role="dialog"` on death modal with `aria-labelledby`
- `aria-live="polite"` on combat log so screen readers announce updates

### NFR-U5-A11Y-02: Reduced Motion
The `settings.accessibility.reducedMotion` setting (already in Unit 1) disables:
- Panel drag inertia (snap directly to position on pointer-up)
- Buff time-remaining tween animations
- CombatScene damage number float tweens (instant pop instead of float)

---

## Memory Footprint

### NFR-U5-MEM-01: Panel Memory Ceiling
- Combat log: 1000 entries × ~200 bytes = 200 KB
- Per-panel DOM: ~5 KB worst case (inventory with 100 slots)
- Total UI memory: < 500 KB

No explicit ceiling — informational only.

---

## Security Compliance Summary (Unit 5 Additions)

| Rule | Status |
|---|---|
| SECURITY-04 (Headers) | INHERITED — meta CSP `style-src 'unsafe-inline'` covers dynamic panel positioning |
| SECURITY-05 (Input Validation) | COMPLIANT — combat log filter values bounded; pending stat alloc bounded |
| SECURITY-09 (Hardening) | COMPLIANT — all DOM writes via `textContent` (never `innerHTML` for user data; only static templates) |
| SECURITY-15 (Exception Handling) | COMPLIANT — panel render wrapped in try/catch; failure logs but doesn't crash UI |

---

## PBT Compliance Summary (Unit 5)

| Rule | Status |
|---|---|
| PBT-01 | COMPLIANT — 5 properties documented in NFR-U5-TEST-03 |
| PBT-02 | COMPLIANT — mini-map coord round-trip; filter on/off symmetry |
| PBT-03 | COMPLIANT — clamp + con color + log size invariants |
| PBT-07 | COMPLIANT — domain generators for stat ranges, viewport sizes |
| PBT-09 | COMPLIANT — fast-check 3 (Unit 1) |
| PBT-10 | COMPLIANT — example-based unit tests alongside PBT for every helper |
