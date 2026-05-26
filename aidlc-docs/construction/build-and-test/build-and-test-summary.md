# EverCrest — Build and Test Summary

## Overview

EverCrest is a browser-based incremental RPG (Phaser 3 + TypeScript + Vite) hosted on Itch.io. v1.0 spans **7 units** built via AI-DLC:

1. Core Setup + Audio + Data
2. Character System
3. World System
4. Combat System
5. UI System
6. Persistence System
7. Prestige System

This document is the **entry point** for running build, tests, and verification across the whole codebase.

---

## Quick Reference

| Goal | Command |
|---|---|
| Install deps | `npm install` |
| Local dev (HMR) | `npm run dev` |
| Production build | `npm run build` |
| Preview prod build | `npm run preview` |
| Unit + PBT tests | `npm test` |
| Coverage | `npm run test:coverage` |
| E2E (Playwright) | `npm run test:e2e` |
| Perf bench (non-blocking) | `npm run bench` |
| Lint | `npm run lint` |
| Format | `npm run format` |
| Everything (test + e2e) | `npm run test:all` |

---

## Documents in This Directory

| File | Purpose |
|---|---|
| `build-instructions.md` | Local + CI build flow |
| `unit-test-instructions.md` | Vitest unit + PBT |
| `integration-test-instructions.md` | Cross-system scenarios |
| `performance-test-instructions.md` | Bench harness + manual perf |
| `build-and-test-summary.md` | This document |

---

## Test Suites and Coverage

| Suite | Tool | Run | Coverage Target |
|---|---|---|---|
| Unit | Vitest | `npm test` | ≥ 85–90 % lines per unit |
| PBT | Vitest + fast-check | (part of `npm test`) | 100 runs default; 500 combat; 10K loot |
| Integration | Vitest | (part of `npm test`) | Behaviour-focused |
| E2E | Playwright | `npm run test:e2e` | Critical user journeys |
| Perf | Vitest bench | `npm run bench` | Non-blocking |

Total `npm test` runtime budget: **< 60 s** on target hardware.

---

## End-to-End Test Coverage (Playwright)

Located in `tests/e2e/`:

| Spec | Scenario |
|---|---|
| `toolbar.spec.ts` | Toolbar renders after character creation; settings click opens overlay |
| `combat-log.spec.ts` | Combat log filters + scroll |
| `panel-drag.spec.ts` | Drag a panel and verify its position persists |
| `save-load.spec.ts` | Create character → reload → slot persists |
| `save-delete.spec.ts` | Delete confirmation flow |
| `save-export-import.spec.ts` | Settings overlay export/import buttons present |
| `prestige-ascension.spec.ts` | Prestige toolbar button hidden until threshold |

Each spec runs against a local Vite preview server started by Playwright. Browsers: Chromium, Firefox, WebKit (per `playwright.config.ts`).

---

## CI Gate (Recommended)

For a green merge to `main`, the following MUST pass:

```bash
npm install --no-fund --no-audit
npm run lint
npm run build         # tsc strict + vite build
npm test              # unit + PBT + integration
npm run test:e2e      # Playwright
```

The following are informational (do not block):

```bash
npm run bench         # perf trend
npm run format:check  # style
```

---

## Manual Acceptance Checklist (v1.0 Vertical Slice)

Run `npm run dev` and verify each scenario in a real browser:

### Boot & Main Menu
- [ ] Game boots without console errors
- [ ] Main menu shows 3 save slots, all empty on fresh install
- [ ] CRT scanline overlay toggles via Settings

### Character Creation
- [ ] Click slot 0 Play button → character creator opens
- [ ] Pick Warrior/Magician/Druid, enter name (3–16 chars), click Create
- [ ] Game scene loads with starting zone (Surefall Glade)
- [ ] Toolbar visible with 9 buttons (Prestige hidden)

### Gameplay
- [ ] Engage a mob; combat ticks; XP awarded on kill
- [ ] Open Character Sheet panel; allocate stat points
- [ ] Open Inventory; loot drops appear; drag items between slots
- [ ] Open Spell Book; memorize spells
- [ ] Move through zone connections (Surefall → Blackburrow → Everfrost → Highpass → Kithicor)

### Combat & Death
- [ ] Player death triggers DeathModal; Respawn returns to play
- [ ] Death debt applied to next XP gain

### Persistence
- [ ] Save auto-triggers (~ every 30 s + on state change after 2 s debounce)
- [ ] Toolbar "Saved X ago" updates after save
- [ ] Refresh page → return to main menu → slot shows character + last-saved time
- [ ] Click Continue → state restored

### Settings + Export/Import
- [ ] Settings overlay shows Export Save / Import Save buttons
- [ ] Export downloads a pretty-printed JSON with descriptive filename
- [ ] Import accepts a valid file, rejects malformed JSON

### Delete Save
- [ ] Click Delete on a slot → confirmation modal
- [ ] Confirm → slot empty again

### Prestige (Requires Level 50)
- [ ] Use Settings → debug or manual XP injection to reach level 50
- [ ] PRESTIGE_THRESHOLD_REACHED event fires → 9th toolbar button reveals with glow
- [ ] Click Prestige → panel opens with 4×10 skill tree + Ascend button
- [ ] Click Ascend → POP cutscene plays 3 phrases; ESC skips
- [ ] After cutscene → MainMenu shows slot reset to level 1 with prestige.ascensionCount = 1
- [ ] Continue → game scene; Character Sheet shows "Aenor, the Reborn"
- [ ] Purchase a stat_bonus_1 node → shards spent, stat applied

---

## Hard Constraints to Verify

| Constraint | Source | Verification |
|---|---|---|
| < 250 KB gzipped initial JS | U1 NFR-U1-PERF-01 | `gzip -kf dist/assets/*.js && ls -lh` |
| < 100 ms p99 save write | U6 NFR-U6-PERF-01 | `npm run bench` |
| < 500 ms p99 load | U6 NFR-U6-PERF-02 | `npm run bench` |
| < 50 ms sync save (beforeunload) | U6 NFR-U6-PERF-03 | bench + manual test |
| < 100 ms p99 ascend sync | U7 NFR-U7-PERF-01 | PrestigeSystem.test.ts asserts via performance.now |
| CSP meta tag present, frame-ancestors allows itch.io | U1 Infra Design | check `dist/index.html` after build |
| All 15 SECURITY rules compliant | U1 Extension | static audit + Zod gates |
| PBT discipline (default 100 runs; 500 combat; 10K loot) | U1 Extension | grep `numRuns` in `tests/pbt/` |

---

## Common Issues at This Stage

| Symptom | Likely Fix |
|---|---|
| `npm test` fails with snapshot mismatch | Schema changed; bump `CURRENT_SAVE_VERSION` and regenerate `tests/snapshots/SaveDataSchema.snapshot.json` |
| Playwright fails: "main-menu-play-button not found" | Selector updated in Unit 6 to `main-menu-play-button-0` (per-slot); update legacy specs |
| Prestige button never appears | Verify CharacterSystem fires LEVEL_UP and PrestigeSystem subscribes; check `import.meta.env.DEV` DAG check passes |
| Save fails with quota error | Manual test exceeded localStorage; clear other tabs; use 3-slot model not legacy single-key |
| Migration test fails | v1 fixture shape changed without updating `tests/fixtures/saves/v1_sample.json` |

---

## Sign-Off Criteria

Before declaring Build and Test stage complete:

- [ ] `npm install` produces no warnings beyond well-known transitives
- [ ] `npm run build` succeeds with no TypeScript errors
- [ ] `npm test` reports 100 % pass with all unit + PBT + integration green
- [ ] `npm run test:e2e` reports 100 % pass on Chromium (other browsers recommended)
- [ ] `npm run bench` runs without crashing (perf targets reviewed manually)
- [ ] Manual acceptance checklist (above) walked through end-to-end at least once
- [ ] Bundle size verified ≤ 250 KB gzipped initial JS
- [ ] `aidlc-docs/audit.md` updated with the Build and Test outcome

After sign-off, the project enters the **Operations** stage (placeholder for v1.1+).
