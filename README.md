# EverCrest

An incremental RPG stylized after the mid-90s MMO **EverQuest**. Built with Phaser 3 + TypeScript and deployed to Itch.io as an HTML5 game.

This repository contains v1.0 of EverCrest: a vertical-slice prototype with three classes (Warrior, Magician, Druid) and five zones spanning levels 1–60.

## Tech Stack

- **Game engine**: Phaser 3.85.2
- **Language**: TypeScript 5.5 (strict mode)
- **Bundler**: Vite 6
- **Tests**: Vitest 2 + fast-check 3 (property-based testing)
- **Linting / formatting**: ESLint 9 + Prettier 3
- **i18n**: i18next 23 (English shipped; i18n-ready)
- **Schema validation**: Zod 3
- **CI/CD**: GitHub Actions
- **Hosting**: Itch.io HTML5 channel (deployed via Butler CLI)

## Getting Started

```bash
# Install dependencies (uses lockfile)
npm ci

# Start the dev server (auto-opens http://localhost:5173)
npm run dev

# Type-check + production build
npm run build

# Preview the production build locally
npm run preview
```

## Quality Gates

```bash
npm run lint            # ESLint
npm run format:check    # Prettier
npm run test            # Vitest (unit + PBT)
npm run test:coverage   # Vitest with coverage (60% line threshold)
npm audit --audit-level=high
```

CI runs all of the above on every push and pull request.

## Project Structure

```
src/
  boot/              Boot scene, GameManager, entry point
  core/              GameState, EventBus, ServiceBase
  data/              DataManager, types, Zod schemas
  scenes/            Phaser scenes (Preload, MainMenu, ...)
  audio/             AudioManager, AudioCacheManager
  ui/overlays/       HTML/CSS overlay components (modals, FPS counter, debug panel)
  utils/             Logger, ChecksumUtil, SettingsManager, ...
  i18n/              i18next setup + t() wrapper
  styles/            EQ-themed CSS

public/
  data/              JSON game data (classes, zones, mobs, items, spells, loot tables)
  locales/en-US/     i18n resource files
  assets/            Sprites, audio, UI graphics

tests/
  unit/              Example-based unit tests
  pbt/               Property-based tests (.pbt.test.ts)
```

## Deployment

EverCrest deploys to Itch.io via the [Butler CLI](https://itch.io/docs/butler/). To set up:

1. Create an Itch.io account and a new HTML game project (slug: `evercrest`).
2. Generate a Butler API key from `https://itch.io/user/settings/api-keys`.
3. Add the key as a GitHub Actions secret: `BUTLER_API_KEY`.
4. Add two repository variables: `ITCH_USER` (your Itch.io username) and `ITCH_GAME` (`evercrest`).
5. Push to `main` — CI builds and deploys automatically.

Game URL: `https://<ITCH_USER>.itch.io/<ITCH_GAME>`.

## Documentation

All design decisions live under `aidlc-docs/`. The most important files:

- `aidlc-docs/inception/requirements/requirements.md` — what we're building
- `aidlc-docs/inception/application-design/application-design.md` — how it's organized
- `aidlc-docs/construction/unit-1-core-setup/` — Unit 1 functional/NFR/infrastructure design

## Status

| Unit | Status |
|---|---|
| Unit 1 — Core Setup + Audio + Data | In progress (this PR) |
| Unit 2 — Character System | Planned |
| Unit 3 — World System | Planned |
| Unit 4 — Combat System | Planned |
| Unit 5 — UI System | Planned |
| Unit 6 — Persistence System | Planned |
| Unit 7 — Prestige System | Planned |

## License

This is a private fan-tribute project. Not affiliated with Daybreak Game Company or the EverQuest IP.
