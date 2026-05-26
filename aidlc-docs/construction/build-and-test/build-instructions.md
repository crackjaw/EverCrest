# EverCrest — Build Instructions

## Prerequisites

| Tool | Required Version |
|---|---|
| Node.js | ≥ 20.0.0 |
| npm | bundled with Node 20 |
| Git | any recent |

Repository is a Vite + TypeScript + Phaser SPA, deployed via Butler CLI to Itch.io's HTML5 channel.

---

## First-Time Setup

```bash
cd /Users/andrewwinder/Documents/projects/EverCrest
npm install              # ~30 s; populates node_modules/
npx playwright install   # one-time browser download for E2E
```

`npm install` pulls all 23 declared dependencies (Phaser, Zod, i18next as runtime + Vite, Vitest, fast-check, Playwright, @testing-library/dom, @vitest/coverage-v8, ESLint, Prettier, jsdom as devDeps).

---

## Local Build

```bash
npm run build
```

This runs two phases sequentially (from `package.json` script `"build": "tsc --noEmit && vite build"`):

1. **`tsc --noEmit`** — TypeScript strict-mode typecheck. Any type error fails the build.
2. **`vite build`** — production bundle into `dist/`. Outputs `index.html`, a hashed JS chunk, CSS chunks, and JSON assets.

Expected output:
- `dist/index.html` — entry HTML with CSP meta tag and CSS links
- `dist/assets/*.js` — bundled application code
- `dist/assets/*.css` — bundled stylesheets
- `dist/data/*.json` — copied from `public/data/` (zones, items, classes, mobs, spells, loot, automation abilities, skill tiers)

Bundle size budget (Unit 1 NFR-U1-PERF-01): **< 250 KB gzipped initial JS**.

---

## Dev Server (Hot Module Reload)

```bash
npm run dev
```

Starts Vite on `http://localhost:5173`. HMR is enabled — edits to `src/**` and `public/**` reload automatically. Use this for iteration; do NOT use the dev server for performance measurement (bundle is unminified).

---

## Preview Production Build

```bash
npm run build
npm run preview   # serves dist/ on localhost:4173
```

Confirms the production bundle works standalone. Useful before Butler upload.

---

## Lint and Format

```bash
npm run lint        # eslint src/ tests/
npm run lint:fix    # auto-fix where possible
npm run format      # prettier write
npm run format:check
```

Lint is informational, not part of `npm run build`. Run before commit.

---

## Build Verification Checklist

After `npm run build` succeeds, verify:

- [ ] No TypeScript errors emitted
- [ ] `dist/` directory created
- [ ] `dist/index.html` exists and contains the CSP meta tag
- [ ] `dist/assets/*.js` bundle is < 250 KB gzipped (check with `gzip -kf dist/assets/*.js && ls -lh dist/assets/*.js.gz`)
- [ ] `dist/data/zones.json` includes the `plane_of_power` entry (added in Unit 7)
- [ ] No console errors or warnings in `npm run preview` boot

---

## Deployment to Itch.io (Reference)

```bash
butler push dist/ <user>/<game>:html5
```

This is the production deploy path. Done via GitHub Actions on push to `main` (per Unit 1 Infrastructure Design). Manual deploys should be rare.

---

## Common Build Failures

| Symptom | Cause | Fix |
|---|---|---|
| `Cannot find module '@/...'` | path alias not registered | check `tsconfig.json` `compilerOptions.paths` and `vite.config.ts` `resolve.alias` |
| `Type 'X' is not assignable to 'Y'` | strict-mode regression | resolve typing, do NOT add `any` or `// @ts-ignore` |
| `vitest` not found at build | dev-only dep missing | `npm install` |
| ESM/CJS import error | mixed module formats | ensure `package.json` `"type": "module"` |
| Snapshot drift fails | save schema changed without version bump | bump `CURRENT_SAVE_VERSION` and regenerate `tests/snapshots/SaveDataSchema.snapshot.json` |

---

## Build Artifacts by Unit (Reference)

| Unit | Touchpoints |
|---|---|
| Unit 1 | Vite config, Phaser scaffold, DataManager, JSON loaders, Logger, Result, AssetRetryWrapper |
| Unit 2 | CharacterSystem, BuffStore, Formulas, EquipmentBonusAggregator |
| Unit 3 | WorldSystem (zones.json includes 5 base + POP), corpse + respawn logic |
| Unit 4 | CombatEngine, AutomationSystem, CombatTelemetry, CombatScene |
| Unit 5 | UIManager, Toolbar, 7 panels + PrestigePanel (Unit 7), CSS files |
| Unit 6 | PersistenceSystem decomposition (8 components), SaveCryptoUtil, QuotaTrimmer, SaveMigrator, Zod schemas, snapshot guard |
| Unit 7 | PrestigeSystem, PrestigeAscensionScene, v1ToV2 migration, save version bump 1→2 |
