# EverCrest — Requirements Document

## Intent Analysis Summary

| Field | Value |
|---|---|
| **User Request** | Create an incremental game stylized as the mid-90s MMO EverQuest, called EverCrest |
| **Request Type** | New Project (Greenfield) |
| **Scope Estimate** | System-wide — full game from scratch |
| **Complexity Estimate** | Complex — game engine integration, multiple interacting systems, progressive gameplay loop |
| **Architecture Target** | Full homage design (all EQ systems architected); v1.0 delivers a vertical slice prototype |

---

## Scope Interpretation Note

The user selected **Full Homage** (Q4) for the design vision and **Vertical Slice / Prototype** (Q9) for v1.0 scope. These are complementary:
- **Architecture** is designed to support all Full Homage systems from day one
- **v1.0 Content** is limited to 1–3 classes, 3–5 zones, and the core gameplay loop
- Systems not content-complete in v1.0 are stubbed or scaffolded for future expansion

---

## Functional Requirements

### FR-01: Platform and Hosting
- The game MUST run in a web browser with no installation required
- The game MUST be deployable to GitHub Pages as a static site
- The game MUST be compatible with modern browsers (Chrome, Firefox, Safari, Edge — current + 1 prior version)

### FR-02: Tech Stack
- **Game Engine**: Phaser 3 (latest stable)
- **Language**: TypeScript
- **Bundler**: Vite (fast HMR, native TypeScript support, GitHub Pages compatible)
- **Testing**: Vitest + fast-check (PBT framework for TypeScript)
- **Audio**: Phaser's built-in Web Audio API; retro sound assets (OGG/MP3)
- **Deployment**: Static output via `vite build` → GitHub Pages

### FR-03: Visual Style
- Hybrid aesthetic: pixel art sprites and icons rendered via Phaser, overlaid with text-heavy HTML/CSS UI panels
- UI panels evoke EverQuest's classic character sheets, zone maps, and chat windows using:
  - Monospace or bitmap fonts
  - Dark stone/parchment color palette with amber/teal accents
  - Bordered panel frames styled after EQ's UI chrome
- CRT scanline or vignette post-processing overlay (optional, toggleable)
- All game art uses pixel art style (low-res sprites, limited palette)

### FR-04: Core Gameplay Loop
- **Phase 1 — Active (early game)**: Player manually initiates combat, casts spells, and uses abilities via button clicks
- **Phase 2 — Semi-passive (mid game)**: Automation unlocks progressively (auto-attack, auto-pull, camp scripts)
- **Phase 3 — Idle (late game)**: Character runs fully automated; player manages macro-level decisions (AA spending, gear upgrades, guild events)
- Each phase transition is gated by player level and/or unlocked abilities

### FR-05: EverQuest-Inspired Game Systems (Design Target — Full Homage)
The following systems are architected into the design. Content depth varies per v1.0 scope:

#### FR-05a: Core Systems (v1.0 — In Scope)
- **Character Classes**: 1–3 classes in v1.0 (e.g., Warrior, Magician, Druid); architecture supports all EQ-original 14 classes
- **Leveling**: XP-based progression from Level 1 to 60; logarithmic XP curves matching EQ's feel; death penalty (XP debt)
- **Zones**: 3–5 zones in v1.0 with distinct environments, mobs, and loot tables; architecture supports zone graph with zone connections
- **Combat**: Turn-based/tick-based combat (6-second ticks matching EQ); hit/miss calculations using ATK, AC, level differential; melee + spell combat types
- **Skills and Spells**: Per-class skill lists; spell memorization (limited slots); spell casting with mana cost and cast time
- **Inventory and Loot**: Slot-based inventory (matching EQ's slot system); mob loot tables with rare item drops; item stats (STR, STA, INT, WIS, AGI, DEX, CHA)
- **Experience Points**: XP gain from kills; group XP sharing; bonus XP for difficult targets

#### FR-05b: Standard Systems (v1.0 — Stubbed, Expand Post-v1.0)
- **Factions**: Per-zone/per-faction alignment scores; faction-gated vendors and dialogue
- **Guilds**: Player joins a guild; guild level and guild bank (single-player simulation)
- **Bazaar/Trading**: NPC vendor market with item pricing; player-driven selling (localStorage auction simulation)
- **Grouping**: Simulated group members (NPC companions) with role-based AI (tank/healer/DPS)

#### FR-05c: Expanded Systems (Post-v1.0 Roadmap)
- **Alternate Advancement (AA)**: Parallel progression system unlocked at Level 60; point-buy ability upgrades
- **Raid Content**: Multi-encounter raid zones with named bosses; requires guild tier advancement
- **Epic Quests**: Class-specific multi-step quest chains rewarding an Epic weapon with unique abilities
- **Server Events**: Timed world events (e.g., Fear Plane invasion); global progression milestones

#### FR-05d: Full Homage Systems (Future Roadmap)
- **Class-specific Epic Weapons**: Unique 1.0 and 1.5 epic variants per class with distinct visual and mechanical effects
- **Necromancer/Druid/Wizard distinctions**: Full class mechanics differentiation with unique playstyle trees
- **Lore Quests**: Zone-specific quest chains with narrative text inspired by EQ's lore
- **Plane of Time Endgame**: Top-tier raid zone; defeating it completes the prestige trigger

### FR-06: Save and Persistence
- All game state MUST be saved to `localStorage` automatically (no user action required)
- Auto-save triggers: every 30 seconds, on zone change, on level up, on major loot event
- Save format: JSON, versioned with a schema version field to support migrations
- Export/import: Player can export save as a JSON file and re-import it (backup/transfer)
- No server, no account, no network required

### FR-07: Single-Player Only (v1.0)
- No multiplayer, no real-time interaction, no server-side state
- All NPC companions/groups are simulated locally
- Leaderboards and social features are out of scope for v1.0

### FR-08: Audio
- Background music: retro-styled looping tracks (OGG/MP3 format); 3–5 zone-specific tracks for v1.0
- Sound effects: attack hit, spell cast, level-up fanfare, item equip, UI click, death (8-bit/16-bit style)
- Volume controls: separate sliders for music and SFX
- Audio can be toggled off completely
- Phaser's built-in `Sound` system handles all audio playback

### FR-09: Prestige System — Plane of Power Ascension
- Unlocked when player defeats the Plane of Time final boss (endgame)
- Activating ascension does NOT reset character progress
- Grants access to a parallel "Planar" progression track:
  - Planar Levels (PL 1–30) with unique abilities and visual effects
  - Planar currency (Marks of Ro) for cosmetic and power upgrades
  - Ascending multiple times increases Planar tier (diminishing incremental power)
- Architecture supports multiple ascension tiers from the start

### FR-10: UI Layout and Panels
- Main game viewport: Phaser canvas (zone background + character/mob sprites)
- Persistent panels (EQ-style):
  - **Character Sheet**: Stats, equipment slots, level, XP bar
  - **Spell Book / Abilities**: Memorized spell slots, available spell list
  - **Inventory**: Grid-based item slots
  - **Chat/Log Window**: Combat log, system messages, lore text
  - **Target Window**: Current mob name, HP bar, level, faction
  - **Buff/Debuff Bar**: Active buffs and debuffs with duration timers
  - **Mini-Map**: ASCII/pixel zone map with player position
- Panels are collapsible and draggable (EQ-style window management)

---

## Non-Functional Requirements

### NFR-01: Performance
- Game loop MUST run at 60 FPS on modern hardware (desktop Chrome/Firefox)
- Save operations MUST complete in under 50ms (localStorage writes are synchronous)
- Initial page load MUST complete in under 5 seconds on a standard broadband connection
- Phaser canvas MUST be responsive (scales to window size without distortion)

### NFR-02: Browser Compatibility
- Target: Chrome 120+, Firefox 120+, Safari 17+, Edge 120+
- WebGL renderer preferred; Canvas fallback required for environments without WebGL

### NFR-03: Security (SECURITY extensions enabled — all rules blocking)
- See Security Extension Rules (SECURITY-01 through SECURITY-15) for full requirements
- Key applicable rules for this static game:
  - **SECURITY-04**: HTTP security headers (CSP, HSTS, X-Frame-Options, etc.) configured via GitHub Pages `_headers` file or meta tags
  - **SECURITY-05**: Input validation on all user-supplied data (save import, settings)
  - **SECURITY-09**: Error handling must not expose internal state; production builds strip debug info
  - **SECURITY-10**: Dependency lock file committed; vulnerability scanning in CI
  - **SECURITY-13**: SRI hashes for any CDN-loaded scripts; save data integrity check on load
  - **SECURITY-15**: Global error handler in Phaser; unhandled rejections caught and logged safely

### NFR-04: Maintainability
- TypeScript strict mode enabled
- Code organized into clearly separated modules: engine, systems, scenes, ui, data, audio
- Game data (mob stats, item tables, zone definitions) stored in external JSON/TypeScript data files, not hardcoded
- No game balance values hardcoded inline — all in data config files

### NFR-05: Testability
- Property-based testing with fast-check (PBT extension enabled — all rules blocking)
- Unit tests for all game formula functions (XP curves, damage calculations, stat formulas)
- Integration tests for game state save/load round-trips
- Vitest as the test runner; PBT tests co-located in `*.pbt.test.ts` files

### NFR-06: Accessibility
- Font sizes configurable (small/medium/large)
- Color contrast meets WCAG 2.1 AA for all UI text
- Keyboard navigation for major UI panels
- Audio descriptions for key game events (optional)

### NFR-07: Deployability
- `npm run build` produces a static output in `dist/`
- GitHub Actions CI workflow: lint → test → build → deploy to GitHub Pages
- All environment-specific config via `.env` files (never hardcoded)

---

## Extension Configuration

| Extension | Enabled | Decided At |
|---|---|---|
| Security Baseline (SECURITY-01 to SECURITY-15) | Yes | Requirements Analysis |
| Property-Based Testing (PBT-01 to PBT-10) | Yes (Full) | Requirements Analysis |

### Security Rules Applicability for This Project (Static Browser Game)

| Rule | Applicable | Notes |
|---|---|---|
| SECURITY-01 | N/A | No server-side data stores; localStorage has no server-managed encryption |
| SECURITY-02 | N/A | No network intermediaries (static site) |
| SECURITY-03 | Yes | Structured client-side logging; no sensitive data in logs |
| SECURITY-04 | Yes | GitHub Pages `_headers` file for security headers |
| SECURITY-05 | Yes | Validate save import JSON; validate all user inputs |
| SECURITY-06 | N/A | No IAM/cloud resources for static frontend |
| SECURITY-07 | N/A | No server network configuration |
| SECURITY-08 | N/A | No user authentication; no server-side endpoints |
| SECURITY-09 | Yes | Error handling, no debug info in prod, no default creds |
| SECURITY-10 | Yes | Lock file committed; npm audit in CI |
| SECURITY-11 | Partial | Secure design principles and misuse-case analysis apply |
| SECURITY-12 | N/A | No user authentication system |
| SECURITY-13 | Yes | SRI for any CDN assets; save data versioned integrity check |
| SECURITY-14 | N/A | No server-side alerting/monitoring infrastructure |
| SECURITY-15 | Yes | Global Phaser error handler; all async operations catch errors |

---

## v1.0 Deliverable Summary

| Feature Area | v1.0 Status |
|---|---|
| Platform: Web browser / GitHub Pages | ✅ In Scope |
| Tech: Phaser 3 + TypeScript + Vite | ✅ In Scope |
| Visual: Hybrid pixel art + text UI | ✅ In Scope |
| 1–3 playable classes | ✅ In Scope |
| 3–5 zones with mobs and loot | ✅ In Scope |
| Core combat loop (active → idle) | ✅ In Scope |
| EQ-style inventory + equipment | ✅ In Scope |
| XP / leveling (1–60) | ✅ In Scope |
| localStorage save/load + export | ✅ In Scope |
| Retro MIDI music + SFX | ✅ In Scope |
| Plane of Power prestige system (architecture) | ✅ In Scope (architecture); endgame content post-v1.0 |
| Factions, Guilds, Bazaar | Stubbed (post-v1.0) |
| AA Points, Raid Content, Epics | Roadmap (post-v1.0) |
| Full 14 classes | Roadmap (post-v1.0) |
