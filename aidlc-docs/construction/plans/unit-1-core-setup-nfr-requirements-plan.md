# Unit 1 (Core Setup + Audio + Data) — NFR Requirements Plan

## Plan Overview

This plan finalizes performance budgets, dependency choices, build pipeline behavior, and operational concerns for Unit 1. Many high-level NFRs were set in `requirements.md`; this plan refines them for Unit 1 specifically.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-requirements.md` — finalized NFR targets for Unit 1
- [x] `tech-stack-decisions.md` — exact dependency versions, library choices, build config decisions

---

## NFR Questions

### Question 1 — Phaser Version Strategy
Which Phaser 3 version should the project pin to?

A) Phaser 3.90.x (latest stable) — newest features and bug fixes, possible minor API changes between minors
B) Phaser 3.70.x — battle-tested LTS-equivalent; older but widely-deployed; smaller community of recent issues
C) Phaser 3.85.x — middle ground; mature feature set, recent enough to be supported
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 2 — Bundle Size Budget
The initial page-load bundle (JS + CSS) needs a target to stay below for the 5-second load NFR. What budget should we enforce?

A) Generous (3 MB gzipped) — Phaser alone is ~1 MB; allows headroom for game code and styles; ~10s on 3G
B) Standard (1.5 MB gzipped) — requires tree-shaking and chunking; ~5s on 3G
C) Aggressive (800 KB gzipped) — requires Phaser to be split into async chunks; <3s on 3G
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 3 — Audio Asset Budget
Music tracks dominate asset size. What total audio budget should v1.0 ship with?

A) Small (5 MB total) — 5 zone music tracks at ~800 KB each (looping, ~90 seconds each); minimal SFX library
B) Medium (15 MB total) — longer zone tracks (~2.5 minutes each), richer SFX library; better atmosphere, slower initial load
C) Streamed (lazy-loaded, no fixed budget) — only the active zone's music is loaded; SFX preloaded; budget tracked per-zone
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 4 — TypeScript Strictness
What TypeScript strictness level should the project enforce?

A) `strict: true` only — Phaser's default; standard strict checking
B) `strict: true` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` — extra runtime safety; some friction with library types
C) `strict: true` + all `--strict-*` flags + `noImplicitOverride` + `noPropertyAccessFromIndexSignature` — maximum strictness
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Test Coverage Threshold
What test coverage threshold should the CI gate enforce?

A) No enforcement — focus on PBT quality over coverage percentages; CI gates on tests passing only
B) Moderate (60% line coverage) — reasonable safety net without over-investing in trivial getter/setter tests
C) High (80% line coverage) — strong correctness signal; meaningful effort to maintain
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 6 — CSP Strictness (SECURITY-04)
The Content Security Policy in `public/_headers` affects what scripts/styles can run. How strict should it be?

A) Maximum lockdown: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'` — no inline styles, no CDN; requires all assets self-hosted
B) Allow inline styles only: same as A but adds `'unsafe-inline'` to `style-src` — easier UI development with dynamic styling; trades some XSS hardening
C) Allow self-hosted fonts via Google Fonts: same as B but adds Google Fonts to `font-src` and `style-src` — easier font choice; small XSS surface increase
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 7 — Source Maps in Production
Should production builds ship source maps?

A) No source maps in production — smaller artifacts, harder for users to debug or for attackers to read original source
B) Hidden source maps — `.map` files generated and uploaded to error tracking (none configured for v1.0), but `sourceMappingURL` comment stripped from JS — best for future error monitoring
C) Public source maps — full source map alongside JS; helpful for community debugging; exposes original source structure
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 8 — Debug Panel in Production
The Logger ring buffer (Question 12 from Functional Design) supports an in-game debug panel. Should it be accessible in production?

A) Hidden but available via key combo (Ctrl+Shift+D) — players can access for bug reports; not advertised in UI
B) Always visible from Settings menu — players see a "Diagnostics" link in settings that opens the debug panel
C) Dev builds only — debug panel completely stripped from production bundle; bug reports use simpler "Copy log to clipboard" button
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Localization Scope
Is internationalization in scope for v1.0?

A) English only — all strings inline in code/JSON; no i18n infrastructure
B) i18n-ready (English only shipped) — all strings extracted via an i18n key system (e.g., `t('main_menu.play')`); single English locale; future locales drop in without code changes
C) Multiple locales at launch — ship at least English + one other (specify after [Answer]: tag below if D)
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 10 — Analytics and Telemetry
Should v1.0 ship with any user analytics or error telemetry?

A) None — purely client-side, no network calls outside GitHub Pages hosting; maximum privacy
B) Error telemetry only — opt-in error reporting (Sentry, Bugsnag, or similar) for unhandled exceptions; player chooses on first launch
C) Anonymous gameplay telemetry — opt-in: which class chosen, total play time, level reached; helps tune game balance post-launch
D) Other (please describe after [Answer]: tag below)

[Answer]: A
