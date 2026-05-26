# Unit 1 — Code Generation Summary

Unit 1 (Core Setup + Audio + Data) generation completed. All steps in `aidlc-docs/construction/plans/unit-1-core-setup-code-generation-plan.md` have been executed and checked off.

## Created Files

### Project Configuration (Step 1)
- `package.json` — npm scripts, pinned Phaser 3.85.2, dev dependencies
- `tsconfig.json` — TypeScript strict mode, ES2022 target, `@/*` path alias
- `vite.config.ts` — `base: './'` for Itch.io, sourcemaps on, Phaser chunked, Terser strips console
- `vitest.config.ts` — 60% line coverage gate, excludes UI/scenes/boot
- `eslint.config.js` — ESLint 9 flat config with TS rules and globals
- `.prettierrc.json` — formatting rules
- `.gitignore`, `.gitattributes`

### CI/CD (Step 2)
- `.github/workflows/ci.yml` — lint + format + test (coverage) + audit + build + Butler deploy to Itch.io

### Bootstrap HTML (Step 3)
- `index.html` — meta CSP (Itch.io-compatible `frame-ancestors`), Google Fonts preconnect, game container
- `public/assets/{sprites,audio/music,audio/sfx,ui}/.gitkeep`

### Domain Types (Step 4)
- `src/data/types/Enums.ts` — CharacterClassId, CharacterStat, EquipmentSlot (21), ArmorType, WeaponType, DamageType, ItemType, Rarity, SpellEffectType, SpellTargetType, ConColor, LogLevel
- `src/data/types/ClassDefinition.ts`
- `src/data/types/MobDefinition.ts`
- `src/data/types/ItemDefinition.ts`
- `src/data/types/SpellDefinition.ts`
- `src/data/types/LootTable.ts`
- `src/data/types/ZoneDefinition.ts`
- `src/data/types/SaveData.ts` (settings excluded — Pattern S-03)
- `src/data/types/SettingsState.ts` (includes DEFAULT_SETTINGS)
- `src/data/types/index.ts` (barrel)

### Core Utilities (Steps 5–8)
- `src/utils/Logger.ts` — structured logger + FIFO 500-entry ring buffer; debug stripped in prod
- `src/utils/ChecksumUtil.ts` — SHA-256 via SubtleCrypto
- `src/utils/SettingsManager.ts` — separate localStorage key (`evercrest_settings`); validates loaded values
- `src/utils/AssetRetryWrapper.ts` — exponential backoff (0/1s/2s/4s); throws CriticalAssetLoadError
- `src/utils/SaveMigrator.ts` — registry pattern stub; Unit 6 will register actual migrations

### Core Infrastructure (Step 9)
- `src/core/GameEvents.ts` — GameEvent enum + GameEventMap typed payload registry
- `src/core/EventBus.ts` — typed Phaser EventEmitter wrapper
- `src/core/ServiceBase.ts` — IDisposable + subscription tracking
- `src/core/GameState.ts` — skeleton with placeholder slices for later units

### Data Layer (Step 10)
- `src/data/schemas/ClassDefinition.schema.ts` — Zod
- `src/data/schemas/MobDefinition.schema.ts`
- `src/data/schemas/ItemDefinition.schema.ts`
- `src/data/schemas/SpellDefinition.schema.ts`
- `src/data/schemas/LootTable.schema.ts`
- `src/data/schemas/ZoneDefinition.schema.ts`
- `src/data/DataManager.ts` — validates all JSON, fail-fast in dev / skip-and-warn in prod, cross-reference checks

### i18n (Step 11)
- `src/i18n/i18n.ts` — i18next init with locale auto-detection, en-US fallback

### Audio (Step 12)
- `src/audio/AudioCacheManager.ts` — adjacent-only LRU policy
- `src/audio/AudioManager.ts` — 2000ms cross-fade, SFX rate limiting, EventBus subscriptions for combat/zone events

### Service Container (Step 13)
- `src/boot/GameManager.ts` — orchestrator with lazy AudioManager init

### UI Overlays (Step 14)
- `src/ui/overlays/GameErrorOverlay.ts` — global error modal with Reload + Copy Diagnostics
- `src/ui/overlays/SaveCorruptionModal.ts` — 3-button recovery (Try Again / Reset / Export)
- `src/ui/overlays/FPSCounter.ts` — opt-in DOM overlay
- `src/ui/overlays/DebugPanel.ts` — Ctrl+Shift+D hotkey, log viewer
- `src/ui/overlays/CharacterCreatorOverlay.ts` — 3 class cards + name validation
- `src/ui/overlays/SettingsOverlay.ts` — volume sliders, scanline toggle, FPS toggle
- `src/ui/overlays/CreditsOverlay.ts`

### CSS Theme (Step 15)
- `src/styles/theme.css` — root CSS tokens, EQ colors, button styles, CRT scanline
- `src/styles/panels.css` — Panel base styles + drag/resize cursors
- `src/styles/main-menu.css` — server-select layout
- `src/styles/overlays.css` — modal, FPS counter, debug panel, character creator

### Phaser Scenes (Step 16)
- `src/boot/BootScene.ts` — minimal text loading screen; creates GameManager
- `src/scenes/PreloadScene.ts` — loads all JSON; initializes DataManager; detects save
- `src/scenes/MainMenuScene.ts` — server-select layout, Play button, Settings/Credits/Quit, CharacterCreator

### Entry Point (Step 17)
- `src/boot/main.ts` — installs global error handlers, DebugPanel, initI18n, starts Phaser

### Game Data (Step 18) — all populated with v1.0 content
- `public/data/classes.json` — Warrior, Magician, Druid
- `public/data/zones.json` — 5 zones (Surefall Glade → Blackburrow → Everfrost → Highpass Hold → Kithicor Forest)
- `public/data/mobs.json` — 15 mobs spanning levels 1–55
- `public/data/items.json` — 17 items: weapons, armor for various slots, accessories, quest items
- `public/data/spells.json` — 15 spells split between Magician and Druid
- `public/data/loot-tables.json` — 15 tiered loot tables (guaranteed/random/rare + gold)

### Locales (Step 19)
- `public/locales/en-US/ui.json`
- `public/locales/en-US/game-data.json`

### Tests (Step 20)
- `tests/setup.ts` — SubtleCrypto polyfill via Node webcrypto
- `tests/unit/utils/Logger.test.ts`
- `tests/unit/utils/ChecksumUtil.test.ts`
- `tests/unit/utils/SettingsManager.test.ts`
- `tests/unit/utils/SaveMigrator.test.ts`
- `tests/unit/utils/AssetRetryWrapper.test.ts`
- `tests/unit/core/EventBus.test.ts`
- `tests/unit/data/DataManager.test.ts`
- `tests/pbt/ChecksumUtil.pbt.test.ts` (PBT-02, PBT-03, PBT-05)
- `tests/pbt/SettingsManager.pbt.test.ts` (PBT-02)
- `tests/pbt/Logger.pbt.test.ts` (PBT-03)

### Documentation (Step 21)
- `README.md` — setup, build, test, deploy instructions
- `aidlc-docs/construction/unit-1-core-setup/code/code-summary.md` (this file)

## File Count

~80 files created across 9 directory roots. The exact count varies slightly with `.gitkeep` files for empty asset folders.

## Verification Steps (Run After Generation)

```bash
npm install
npm run lint
npm run format:check
npm run test
npm run build
npm run dev   # Open http://localhost:5173 and verify MainMenu loads
```

## Story / Requirement Coverage

All stories listed in the code generation plan's traceability table have their Unit 1 portion implemented. Remaining stories (FR-04, FR-05a-d, FR-06, FR-09, FR-10) depend on Units 2–7.

## Outstanding Items for Build & Test Stage

- Run `npm install` to generate `package-lock.json`
- Verify zero TypeScript errors with `npm run build`
- Verify all tests pass with `npm run test`
- Verify CI workflow runs green
- (Once Itch.io project exists) Configure GitHub Secrets and verify Butler deploy

## Asset Notes

- Audio (`public/assets/audio/music/*.ogg`, `public/assets/audio/sfx/*.ogg`) are referenced by ID throughout the code but the actual audio files have not been bundled. The AudioManager and DataManager handle missing assets gracefully (log warnings, continue). These are content items, not code, and can be added incrementally.
- Sprite assets (`public/assets/sprites/`, `public/assets/ui/`) similarly are referenced by key but not bundled.
- The bootstrap flow shows text-only loading rather than the EQ-styled loading-bar sprite until those assets are provided.
