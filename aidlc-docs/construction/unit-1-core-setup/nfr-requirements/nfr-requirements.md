# Unit 1 — NFR Requirements

## Performance Requirements

### NFR-U1-PERF-01: Frame Rate
- **Target**: 60 FPS sustained during normal gameplay (zone exploration + combat tick)
- **Acceptable degradation**: Brief drops to 30 FPS during zone transitions (cross-fade animation, asset decode)
- **Hardware target**: 2020-era mid-tier laptops (Intel UHD 620 / Apple M1 baseline)
- **Measured via**: Phaser's built-in FPS counter (toggle via debug panel)

### NFR-U1-PERF-02: Initial Page Load
- **Target**: First Contentful Paint < 2s on standard broadband (50 Mbps)
- **Target**: Interactive MainMenu < 5s on standard broadband (per requirements.md NFR-01)
- **Bundle budget**: ≤ 3 MB gzipped initial bundle (JS + CSS + critical assets)
  - Phaser 3: ~1 MB gzipped
  - Game code (v1.0): expected ~300 KB gzipped
  - Headroom: ~1.7 MB for incremental growth
- **Acceptable degradation**: Up to 10s on 3G connections (gracefully degrades; loading bar visible throughout)
- **Measured via**: Lighthouse Performance audit in CI; manual smoke test on throttled connection

### NFR-U1-PERF-03: Audio Asset Loading (Lazy-Loaded Strategy)
- **Bootstrap audio load**: PreloadScene loads tutorial zone music (Surefall Glade) + all SFX (~2-3 MB total)
- **On-demand audio load**: Each subsequent zone music track loaded on first zone transition; cached in-memory thereafter
- **Decode time budget**: < 500ms for any single music track decode
- **Cross-fade fallback**: If next zone's music hasn't finished loading when player triggers transition, fade-out current track but defer fade-in until track ready (no audio gap > 2s)
- **Per-track size**: No fixed budget (Q3 answer C); recommend ≤ 3 MB per track for reasonable on-demand load times

### NFR-U1-PERF-04: localStorage Save Performance
- **Target**: Full save (serialize + checksum + write) < 50ms (per requirements.md NFR-01)
- **Validation**: Benchmark in unit tests using Performance API
- **Mitigation**: If save consistently exceeds 50ms, defer to `requestIdleCallback` (next-frame save)

### NFR-U1-PERF-05: Data Validation Performance
- **Target**: Full validation of all 6 JSON files completes in < 200ms
- **Approach**: Synchronous validation in `DataManager.initialize()`; UI shows loading indicator
- **Failure mode**: If validation exceeds 200ms in production, log warning to ring buffer

---

## Browser Compatibility

### NFR-U1-BROWSER-01: Supported Browsers
| Browser | Minimum Version | Notes |
|---|---|---|
| Chrome | 120+ | Primary dev target |
| Firefox | 120+ | OGG audio native, no fallback needed |
| Safari | 17+ | OGG support landed in Safari 14; 17+ aligns with requirements.md |
| Edge | 120+ | Chromium-based, parity with Chrome |

### NFR-U1-BROWSER-02: WebGL / Canvas Fallback
- Phaser config requests WebGL renderer; falls back to Canvas if unavailable
- Game must remain playable on Canvas renderer (slight FPS drop acceptable)
- No WebGL2-specific features used

### NFR-U1-BROWSER-03: Required Browser APIs
| API | Used For | Fallback |
|---|---|---|
| Web Audio API | AudioManager music/SFX | None — game requires audio support |
| localStorage | PersistenceSystem | Show error if unavailable; game runs without saves |
| SubtleCrypto (SHA-256) | ChecksumUtil | None — required for save integrity |
| FileReader | Save import | None — disable import feature if unavailable |
| KeyboardEvent | Hotkeys, debug panel toggle | None — required for full UX |

---

## Security Requirements (NFR Refinements)

### NFR-U1-SEC-01: Content Security Policy (Q6 — Option C)
The `public/_headers` file MUST set:

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data:; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), microphone=(), camera=()
```

**Justification for `'unsafe-inline'` in `style-src`** (SECURITY-04 documented exception):
- EQ-style draggable panels require dynamic positioning via inline `style="left: 234px; top: 156px"` attributes
- Avoiding `'unsafe-inline'` would require generating a unique style class per drag event — significant runtime cost
- Risk accepted: XSS surface limited because no user-generated content is ever rendered as HTML

**Justification for Google Fonts** (Q6 answer C):
- EQ-style pixel font "Press Start 2P" and body font "IM Fell DW Pica" are served from Google Fonts
- SRI hashes used for the linked stylesheets (SECURITY-13)
- Self-hosting these fonts is an option for future hardening

### NFR-U1-SEC-02: No External Network Calls
- `connect-src 'self'` blocks all fetch/XHR to external origins
- Game runs fully offline after initial load (subject to font availability)
- No analytics, no telemetry, no error reporting service (Q10 answer A)

### NFR-U1-SEC-03: Source Map Exposure (Q7 — Option C)
- Production builds ship public source maps (`.map` files alongside `.js`)
- `sourceMappingURL` comment retained in JS bundles
- **Documented trade-off** (deviates from SECURITY-09 default):
  - Pro: Community contributors can debug deployed builds; open-source-friendly
  - Con: Original source structure visible to anyone inspecting bundles
  - Mitigation: No secrets in source code (SECURITY-12 enforced); game logic is not commercially sensitive

### NFR-U1-SEC-04: Debug Panel Access (Q8 — Option A)
- Debug panel hidden by default in production
- Toggle hotkey: `Ctrl+Shift+D` (Windows/Linux) / `Cmd+Shift+D` (macOS)
- Panel displays Logger ring buffer (500 entries) with copy-to-clipboard
- Not advertised in Settings UI; documented in player-facing FAQ

### NFR-U1-SEC-05: All Other SECURITY Rules
See `requirements.md` NFR-03 for the full SECURITY-01 to SECURITY-15 applicability map.

---

## Code Quality Requirements

### NFR-U1-QUAL-01: TypeScript Strictness (Q4 — Option A)
- `tsconfig.json` configures:
  ```json
  {
    "strict": true,
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noEmit": true
  }
  ```
- No `any` types except where library boundaries require them (Phaser cache returns are typed defensively)
- All public APIs have explicit return types

### NFR-U1-QUAL-02: Test Coverage Threshold (Q5 — Option B)
- CI enforces **≥ 60% line coverage** across the entire codebase
- Vitest's `coverage.thresholds.lines: 60` enforces failure on regression
- PBT tests count toward coverage
- UI panels and Phaser scene `create()` methods are excluded from coverage requirement (difficult to test meaningfully)

### NFR-U1-QUAL-03: Linting
- ESLint with `@typescript-eslint/recommended` + `@typescript-eslint/recommended-requiring-type-checking`
- Prettier for consistent formatting
- CI runs `npm run lint` and `npm run format:check`; PR cannot merge with lint errors

### NFR-U1-QUAL-04: Pre-commit Hooks (Optional Recommendation)
- Husky + lint-staged for local pre-commit lint/format checks
- Not required for CI but recommended for developer experience

---

## Localization Requirements (Q9 — Option B)

### NFR-U1-I18N-01: i18n-Ready Architecture
- All user-facing strings extracted to locale resource files (JSON or TypeScript)
- v1.0 ships English only (`en-US`)
- Architecture supports adding additional locales in future without code changes
- Library: `i18next` (lightweight, framework-agnostic, well-maintained)

### NFR-U1-I18N-02: String Externalization Coverage
- All strings in MainMenuScene, CharacterCreator, Settings, Credits → externalized
- Game data (zone names, mob names, item names, spell names, lore text in JSON) → externalized into locale-specific JSON files for future translation
- v1.0: `locales/en-US/ui.json` + `locales/en-US/game-data.json`

### NFR-U1-I18N-03: Default Locale
- Default: `en-US`
- Auto-detection: read `navigator.language` and match to available locales; fall back to `en-US`
- User override: locale selector in Settings (v1.0: only English option visible)

---

## Reliability Requirements

### NFR-U1-REL-01: Graceful Degradation
- Audio decode failure: log warning, skip affected SFX/music; no game halt
- Sprite load failure: render placeholder magenta square + log warning; no game halt
- Save quota exceeded: prompt user to export current save, then offer to delete old data

### NFR-U1-REL-02: Error Recovery (per business-rules.md EH-01 to EH-04)
- Global error handler catches all unhandled errors
- Logger ring buffer captures last 500 events for bug reports
- No silent failures: every caught error logs at WARN or ERROR level

---

## Operability Requirements

### NFR-U1-OPS-01: Deployment Pipeline
- GitHub Actions workflow on push to `main`:
  1. Checkout
  2. Setup Node.js (LTS — Node 20)
  3. `npm ci` (use lockfile)
  4. `npm run lint`
  5. `npm run test` (with coverage threshold)
  6. `npm run build`
  7. `npm audit --audit-level=high` (fails CI on high/critical vulnerabilities)
  8. Deploy `dist/` to GitHub Pages

### NFR-U1-OPS-02: CI Time Budget
- Total CI run < 5 minutes
- Test suite < 90 seconds
- Build < 60 seconds
- If CI exceeds budget, investigate before adding more checks

### NFR-U1-OPS-03: Asset Optimization
- All sprite assets PNG-optimized (lossless, palette-quantized where possible)
- All audio assets OGG Vorbis quality 4 (~96kbps) for music, quality 3 (~80kbps) for SFX
- Vite plugin: built-in asset hashing for cache-busting

### NFR-U1-OPS-04: GitHub Pages Configuration
- Custom domain optional (future)
- `public/_headers` deployed for security headers (GitHub Pages supports this via Cloudflare Pages-style headers; alternative: use a meta tag fallback in `index.html` for browsers that ignore `_headers`)
- 404 page falls back to `index.html` (SPA behavior; alternative: dedicated 404 page)

---

## Maintainability Requirements

### NFR-U1-MAINT-01: Code Organization
- Per `application-design.md` directory structure
- No file > 400 lines (suggest splitting)
- Per-file: single responsibility (one class or one logical grouping of functions)

### NFR-U1-MAINT-02: Documentation
- README.md with setup, build, test, deploy instructions
- Each major directory has a brief `_README.md` explaining its role
- Public methods have JSDoc/TSDoc comments for non-obvious behavior only (per CLAUDE.md guidance)

### NFR-U1-MAINT-03: Dependency Management
- All dependencies pinned to exact versions in `package.json` (SECURITY-10)
- `package-lock.json` committed
- Dependabot or Renovate enabled for security updates (future)
- Run `npm outdated` quarterly for dependency review

---

## Summary of Key Decisions

| Decision | Value | Source |
|---|---|---|
| Phaser version | 3.85.x | Q1 |
| Bundle budget | 3 MB gzipped | Q2 |
| Audio strategy | Lazy-loaded per zone | Q3 |
| TypeScript strictness | `strict: true` only | Q4 |
| Test coverage threshold | 60% lines | Q5 |
| CSP policy | Strict + 'unsafe-inline' for styles + Google Fonts | Q6 |
| Source maps | Public in production | Q7 |
| Debug panel | Ctrl+Shift+D hotkey | Q8 |
| Localization | i18n-ready, English only shipped | Q9 |
| Analytics/telemetry | None | Q10 |
