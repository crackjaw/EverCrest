# Unit 5 — Tech Stack Decisions

## New Dependencies

### `@playwright/test` (^1.49.0)
**Reason**: Q6 = B introduces Playwright e2e tests for full drag/resize/panel interaction flows that can't be reliably tested in jsdom (which doesn't compute layout).

**Added to**: `devDependencies` in `package.json`
**CI integration**: New `npm run test:e2e` script; runs in a separate CI job (parallel to unit tests)
**Browsers**: Chromium only in v1.0 (matches our primary target; adds ~150 MB to CI cache but acceptable)

### `@testing-library/dom` (^10.4.0)
**Reason**: Provides ergonomic helpers for asserting DOM structure and simulating events in integration tests (used inside Vitest + jsdom tests).

**Added to**: `devDependencies` in `package.json`

These two are the **only** new packages. All other UI needs (DOM API, event listeners, CSS transforms) are browser-native.

---

## Updated `package.json` scripts

```json
{
  "scripts": {
    // ...existing...
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:all": "npm run test && npm run test:e2e"
  }
}
```

---

## `playwright.config.ts` (new)

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    headless: true,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
```

---

## Updated `vitest.config.ts`

Remove `src/ui/**` from the coverage exclusion list — Unit 5 adds real testable code there:

```typescript
exclude: [
  'src/scenes/**',
  'src/boot/**',
  '**/*.config.ts',
  'tests/**',
  'src/**/*.d.ts',
  // 'src/ui/**',   ← REMOVED in Unit 5
],
```

---

## Pointer Events API (Q5 = A — touch + mouse)

No library; native browser API. Touch and mouse unified under `pointerdown`/`pointermove`/`pointerup`. Tested in Playwright via the `touchscreen` API.

```typescript
// Example:
titleBar.addEventListener('pointerdown', this.onPointerDown);
// Capture pointer to receive move/up events even when pointer leaves the element:
titleBar.setPointerCapture(event.pointerId);
```

---

## CombatLog Virtualization Strategy (Q3 = C)

No virtualization library. Implementation: maintain a 1000-entry array in memory; rendering function slices the last 200 and rebuilds the DOM.

```typescript
class CombatLogPanel {
  render(): void {
    const filtered = this.model.getAll().filter(e => shouldShowMessage(e, filters));
    const visible = filtered.slice(-200);   // last 200
    this.body.replaceChildren(...visible.map(this.renderEntry.bind(this)));
    if (this.autoScroll) this.body.scrollTop = this.body.scrollHeight;
  }
}
```

If the user scrolls up, set `autoScroll = false` (detected via scroll handler).

---

## DOM Rendering Pattern

- **Most panels**: `body.replaceChildren(...newChildren)` for atomic swap (cheap; browser optimizes)
- **CombatLog**: same `replaceChildren` but slice to last 200 first

No third-party reconciler/diffing library.

---

## CSS Additions

New files under `src/styles/`:
- `toolbar.css` — top strip styles
- `combat-log.css` — message colors + filter row
- `panel-grids.css` — inventory grid, equipment paper-doll, spell book
- `death-modal.css` — UIManager-owned death modal

All theme tokens reuse `theme.css` from Unit 1.

---

## File Additions

### Source files (Code Generation)
- `src/ui/UIManager.ts`
- `src/ui/Toolbar.ts`
- `src/ui/panels/Panel.ts` (abstract base)
- `src/ui/panels/CharacterSheetPanel.ts`
- `src/ui/panels/InventoryPanel.ts`
- `src/ui/panels/SpellBookPanel.ts`
- `src/ui/panels/CombatLogPanel.ts`
- `src/ui/panels/BuffBarPanel.ts`
- `src/ui/panels/TargetWindow.ts`
- `src/ui/panels/MiniMapPanel.ts`
- `src/ui/panels/CombatLogModel.ts`
- `src/ui/panels/DefaultLayouts.ts`
- `src/ui/overlays/DeathModal.ts`
- `src/ui/helpers/clamp.ts`
- `src/ui/helpers/conColor.ts`
- `src/styles/toolbar.css`, `combat-log.css`, `panel-grids.css`, `death-modal.css`

### Test files
- `tests/unit/ui/panels/*` (jsdom + Vitest)
- `tests/unit/ui/helpers/*`
- `tests/pbt/ConColor.pbt.test.ts`
- `tests/pbt/CombatLogModel.pbt.test.ts`
- `tests/pbt/PanelClamp.pbt.test.ts`
- `tests/e2e/panel-drag.spec.ts` (Playwright)
- `tests/e2e/combat-log.spec.ts`
- `tests/e2e/toolbar.spec.ts`

### Modified
- `package.json` — add `@playwright/test`, `@testing-library/dom`, new scripts
- `vitest.config.ts` — remove `src/ui/**` from coverage exclude
- `playwright.config.ts` — new file
- `src/data/types/SaveData.ts` — `uiLayout: SerializedUILayoutState`
- `src/data/types/index.ts` — barrel
- `src/boot/GameManager.ts` — instantiate UIManager (lazy in GameScene)
- `src/boot/main.ts` — REMOVE temporary SHOW_DEATH_MODAL subscriber
- `src/scenes/CombatScene.ts` — replace "IN COMBAT" placeholder with Phaser action bar (Q13 = A)
- `src/scenes/PreloadScene.ts` — preload spell + buff sprite atlases (placeholder paths for v1.0)

---

## Decisions Summary

| Concern | Decision |
|---|---|
| Drag/resize frame rate | 60 FPS via `transform: translate(...)` |
| Panel render | `body.replaceChildren()`; full wipe per render |
| Combat log | 1000 in memory; render last 200 |
| Save trigger | drag-end + resize-end + visibility-toggle + reset |
| Touch input | Pointer Events API (native) |
| UI testing | Vitest + Testing Library (jsdom) + Playwright e2e |
| Reset Layout | Reset positions/sizes/visibility; preserve filters |
| Concurrent renders | Synchronous in subscription order |
| Accessibility | WCAG 2.1 AA |
| New dependencies | `@playwright/test`, `@testing-library/dom` |
