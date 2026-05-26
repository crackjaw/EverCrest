# Unit 1 — Deployment Architecture

## End-to-End Deployment Flow

```
Phase 1: Development                Phase 2: CI/CD                  Phase 3: Distribution

┌────────────────┐                ┌────────────────────┐           ┌────────────────────┐
│  Developer     │                │ GitHub Actions     │           │  Itch.io           │
│  (local)       │  git push      │ (Ubuntu Latest)    │           │  (HTML5 hosting)   │
│                │ ───────────►   │                    │ ─────────►│                    │
│  Vite dev      │                │ Lint → Test →      │  butler   │  Game accessible   │
│  localhost:    │                │ Audit → Build →    │  push     │  at /evercrest URL │
│  5173          │                │ Zip → Butler Push  │           │                    │
└────────────────┘                └────────────────────┘           └─────────┬──────────┘
                                                                             │
                                                                             │
                                                                             ▼
                                                                   ┌──────────────────┐
                                                                   │  Player Browser  │
                                                                   │  (Chrome/Firefox │
                                                                   │   /Safari/Edge)  │
                                                                   └──────────────────┘
```

---

## Deployment Pipeline Diagram

```mermaid
flowchart LR
    Dev[Developer<br/>commits + pushes] --> Branch{Branch?}
    Branch -->|main| CI_Main[CI: Build + Test + Deploy]
    Branch -->|PR| CI_PR[CI: Build + Test only]

    CI_Main --> Lint[ESLint + Prettier]
    Lint --> Test[Vitest + fast-check<br/>≥ 60% coverage]
    Test --> Audit[npm audit<br/>--audit-level=high]
    Audit --> Build[vite build<br/>→ dist/]
    Build --> Version[Stamp version.txt<br/>commit SHA + timestamp]
    Version --> Butler[butler push dist/<br/>→ Itch.io HTML5 channel]
    Butler --> Live[Live on Itch.io<br/>https://user.itch.io/evercrest]

    CI_PR --> Lint_PR[ESLint + Prettier]
    Lint_PR --> Test_PR[Vitest + fast-check]
    Test_PR --> Build_PR[vite build]
    Build_PR --> StopPR((PR ready<br/>for review))

    style Live fill:#4CAF50,stroke:#1B5E20,color:#fff
    style StopPR fill:#CE93D8,stroke:#6A1B9A,color:#000
    style Butler fill:#FFA726,stroke:#E65100,color:#000
```

---

## Stage Details

### Stage 1: Local Development
- **Tool**: Vite dev server (`npm run dev`)
- **URL**: `http://localhost:5173`
- **Hot Module Reload**: yes (all TS/CSS edits)
- **Asset serving**: Vite serves `public/` and processes `src/`
- **No production CSP applied** (dev mode uses relaxed Vite defaults)

### Stage 2: Pull Request CI
- **Trigger**: `pull_request` to `main`
- **Steps**: checkout → setup-node@20 → npm ci → lint → format check → test (coverage gate 60%) → audit → build
- **Outputs**: pass/fail status for PR merge gate
- **No deploy**: PRs do NOT deploy (Q4 = A)

### Stage 3: Main Branch CI + Deploy
- **Trigger**: `push` to `main` (typically from PR merge)
- **Job 1 — `build-test`**: Same as PR steps; also uploads `dist/` as Actions artifact (retention: 90 days, Q6 = A)
- **Job 2 — `deploy`**: Downloads Butler CLI, authenticates with `BUTLER_API_KEY` secret, pushes `dist/` to Itch.io HTML5 channel

### Stage 4: Distribution via Itch.io
- **Storage**: Itch.io CDN serves the uploaded artifacts
- **URL pattern**: `https://<itchio-username>.itch.io/evercrest`
- **Embedding**: Game runs inside Itch.io's iframe wrapper
- **Versioning**: Butler maintains a history of all uploads; can roll back via Itch.io web UI

### Stage 5: Player Browser
- Player navigates to the Itch.io game page
- Itch.io serves wrapper page with embedded iframe
- iframe loads our `index.html` from Itch.io's CDN
- Phaser bootstraps; PreloadScene loads JSON + assets
- MainMenuScene renders → player clicks Play → GameScene starts
- `localStorage` saves persist client-side (scoped to Itch.io subdomain)

---

## Deployment Artifact Structure

After `npm run build`, the `dist/` directory contains:

```
dist/
├── index.html                     # Bootstrap HTML with meta CSP
├── version.txt                    # commit SHA + timestamp
├── assets/
│   ├── phaser-{hash}.js           # Phaser library chunk (~1 MB gzipped)
│   ├── phaser-{hash}.js.map       # source map (public, Q7 = C)
│   ├── main-{hash}.js             # Game code (~300 KB gzipped)
│   ├── main-{hash}.js.map
│   ├── style-{hash}.css           # EQ chrome CSS (~30 KB gzipped)
│   ├── style-{hash}.css.map
│   ├── data/                      # JSON game data
│   │   ├── classes.json
│   │   ├── zones.json
│   │   ├── mobs.json
│   │   ├── items.json
│   │   ├── spells.json
│   │   └── loot-tables.json
│   ├── sprites/                   # Sprite atlases + individual sprites
│   ├── audio/
│   │   ├── music/                 # 5 zone music tracks (OGG, lazy-loaded)
│   │   └── sfx/                   # 8 SFX (OGG, preloaded)
│   ├── fonts/                     # Self-hosted fonts (future; v1.0 uses Google Fonts)
│   └── ui/                        # Loading bar sprites
└── locales/
    └── en-US/
        ├── ui.json
        └── game-data.json
```

The entire `dist/` directory is zipped and uploaded to Itch.io's HTML5 channel via Butler.

---

## Butler Upload Configuration

Butler is configured via command-line arguments in CI:

```bash
butler push dist/ <itchio-username>/evercrest:html5 \
  --userversion-file dist/version.txt
```

| Arg | Purpose |
|---|---|
| `dist/` | Directory to upload |
| `<user>/evercrest` | Itch.io project identifier |
| `:html5` | Channel (sub-version of the project; allows multi-channel support for desktop builds later) |
| `--userversion-file` | Tells Itch.io this build's version label (taken from `version.txt`) |

Butler's behavior:
- Computes diff against last uploaded build
- Uploads only changed files (delta upload)
- Atomically swaps the live build only after upload completes
- Maintains history of all uploads (rollback via Itch.io web UI)

---

## Disaster Recovery

### Source Code Loss
- **Primary**: GitHub repository
- **Backup**: Git history is sufficient (Q7 = A); no separate mirror

### Build Artifact Loss
- GitHub Actions retains build artifacts for 90 days
- Worst case: rebuild from a tagged commit

### Itch.io Account Loss
- All builds rebuild-able from GitHub source
- Player saves are localStorage; tied to Itch.io subdomain — lost if account is recreated under a different URL
- Acceptable trade-off given private repo + single-developer project

### Save Data Loss (Player Side)
- Players can export saves via the in-game Export button (Unit 6 — Persistence System)
- Itch.io subdomain stability under our control via account ownership

---

## Performance and Cost

| Resource | Expected Usage | Cost |
|---|---|---|
| GitHub Actions minutes | ~5 min per deploy; ~50 deploys/month = 250 min | $0 (within 2,000 min free tier) |
| Itch.io storage | ~30 MB project size | $0 (within 1 GB free tier) |
| Itch.io bandwidth | Variable; Itch.io includes generous bandwidth on free tier | $0 |
| GitHub repo storage | < 100 MB after assets | $0 (private repo with Actions is free) |

**Total infrastructure cost**: $0/month for v1.0.

---

## Compliance and Audit

| Compliance Concern | Status |
|---|---|
| Source code auditable | Yes — GitHub history, branch protection on `main` |
| Build reproducibility | Yes — `package-lock.json` committed; pinned Node 20 LTS |
| Deploy auditability | Yes — GitHub Actions logs every deploy; Butler maintains upload history |
| Security headers | Partial — CSP via meta; HSTS/X-Frame-Options/etc. controlled by Itch.io (documented trade-off) |
| Privacy | High — no analytics, no telemetry; only client-side state in `localStorage` |
| Open source | No — private repo (Q1 = B); source maps are public per Itch.io deployment |

**Note on source maps**: While the GitHub repo is private (Q1 = B), the public source maps deployed to Itch.io (Q7 = C from NFR Requirements) expose the source structure. If full source code privacy is desired, set Vite `sourcemap: 'hidden'` to retain map files for debugging without serving them. This conflicts with the original Q7 answer; flagged for review.

---

## Open Items (For Code Generation Stage)

| Item | Notes |
|---|---|
| Itch.io username | Required for Butler push target; provided during initial setup |
| Project slug | Confirmed: `evercrest` |
| `BUTLER_API_KEY` | Generated and added to GitHub Secrets before first deploy |
| Reconcile public source maps with private repo | Decision: leave as-is unless flagged; source maps already noted as trade-off in NFR Requirements |
