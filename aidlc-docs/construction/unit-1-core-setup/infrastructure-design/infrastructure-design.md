# Unit 1 — Infrastructure Design

## Platform Decision: Itch.io (Replaces GitHub Pages)

**The hosting platform has changed from GitHub Pages to Itch.io.** This decision overrides several earlier choices made in NFR Requirements. The "Upstream Document Overrides" section below tracks all impacted decisions.

---

## Service Inventory

| Service | Purpose | Provider | Cost |
|---|---|---|---|
| **Source code hosting** | Git repository (private) | GitHub | Free (private repos with Actions) |
| **CI/CD** | Lint, test, build, package, deploy | GitHub Actions | Free tier (2,000 min/mo) |
| **Game hosting** | Static HTML5 game distribution | Itch.io | Free |
| **Game distribution** | Player downloads / browser-play | Itch.io | Free |
| **Asset storage** | All audio, sprites, JSON data | In-repo (bundled into Itch.io upload) | Free |
| **Save data storage** | Player game state | Browser `localStorage` (client-side) | Free |
| **Build artifact storage** | GitHub Actions artifacts (90-day retention) | GitHub | Free tier |
| **Monitoring** | None (Q10 = A) | — | — |

**No infrastructure required for**: databases, message queues, load balancers, API gateways, server compute, secrets vaults (other than GitHub Secrets for one Butler API key), DNS (Itch.io subdomain is sufficient).

---

## Operational Topology

```
┌────────────────────────────────────────────────────────────────────┐
│                                                                    │
│  Developer Workstation                                             │
│  ┌───────────────────────────┐                                     │
│  │  npm run dev (Vite)       │                                     │
│  │  → localhost:5173         │                                     │
│  └─────────────┬─────────────┘                                     │
│                │ git push                                          │
│                ▼                                                   │
│  ┌───────────────────────────┐                                     │
│  │  GitHub (private repo)    │                                     │
│  │  EverCrest                │                                     │
│  └─────────────┬─────────────┘                                     │
│                │ on push to main                                   │
│                ▼                                                   │
│  ┌───────────────────────────────────────────┐                     │
│  │  GitHub Actions Runner (ubuntu-latest)    │                     │
│  │  ┌─────────────────────────────────────┐  │                     │
│  │  │ 1. Checkout                         │  │                     │
│  │  │ 2. Setup Node 20                    │  │                     │
│  │  │ 3. npm ci                           │  │                     │
│  │  │ 4. npm run lint                     │  │                     │
│  │  │ 5. npm run test:coverage            │  │                     │
│  │  │ 6. npm audit --audit-level=high     │  │                     │
│  │  │ 7. npm run build                    │  │                     │
│  │  │ 8. Zip dist/                        │  │                     │
│  │  │ 9. butler push dist.zip user/...    │  │                     │
│  │  └─────────────────────────────────────┘  │                     │
│  └────────────────────┬──────────────────────┘                     │
│                       │ butler push (HTTPS API)                    │
│                       ▼                                            │
│  ┌──────────────────────────────────────────────────┐              │
│  │  Itch.io                                         │              │
│  │  Channel: user/evercrest:html5                   │              │
│  │  URL: https://<user>.itch.io/evercrest           │              │
│  │  ┌────────────────────────────────────────────┐  │              │
│  │  │  Iframe embedded on Itch.io game page      │  │              │
│  │  │  → loads dist/index.html                   │  │              │
│  │  │  → Phaser game runs in browser sandbox     │  │              │
│  │  │  → localStorage stored client-side         │  │              │
│  │  └────────────────────────────────────────────┘  │              │
│  └──────────────────────┬───────────────────────────┘              │
│                         │                                          │
│                         ▼                                          │
│                  ┌────────────┐                                    │
│                  │  Player    │                                    │
│                  │  Browser   │                                    │
│                  └────────────┘                                    │
│                                                                    │
└────────────────────────────────────────────────────────────────────┘
```

---

## Itch.io HTML5 Game Hosting Constraints

### Iframe Sandbox
- Itch.io serves HTML5 games inside an iframe on the game's page
- Embedding origins: `itch.io`, `*.itch.io`, `*.itch.zone`
- Our CSP must allow these origins in `frame-ancestors` directive
- `X-Frame-Options: DENY` would BREAK the game; remove this header

### Path Structure
- Itch.io serves uploaded files from a sandboxed CDN URL (e.g., `https://html.itch.zone/.../index.html`)
- All asset references in our build MUST use relative paths (`./assets/...`)
- Vite config: `base: './'` (NOT `/EverCrest/` as previously specified for GitHub Pages)

### Security Headers
- Itch.io controls top-level HTTP headers; we cannot set HSTS, X-Frame-Options, etc.
- CSP must be enforced via `<meta http-equiv="Content-Security-Policy">` in our `index.html`
- Browser support for meta CSP: all our target browsers honor `default-src`, `script-src`, `style-src`, `img-src`, `font-src`, `connect-src`, `frame-ancestors`
- Some directives are header-only: `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy` — these we lose in the move from GitHub Pages

### Audio Autoplay
- Itch.io iframe inherits browser audio autoplay restrictions
- Music MUST start only after user interaction (already in design — starts on "Enter World" / "Play" button click)
- No-op SFX before first user gesture (silent if attempted; not an error)

### Storage
- `localStorage` works inside Itch.io iframe (sandboxed to itch.zone origin)
- ~10MB quota typical; our saves are KB-scale, no concern
- Players' saves are tied to the Itch.io subdomain — they persist across game updates but are lost if Itch.io ever changes the subdomain

### File Size Limits
- Itch.io free tier: 1 GB per game upload
- Our v1.0 expected size: ~30 MB (including all audio + sprites + game code) — well within limits

---

## Upstream Document Overrides

The Itch.io platform decision changes several decisions made earlier. Tracked here as authoritative overrides:

| Earlier Decision | Original Value | Updated Value |
|---|---|---|
| `requirements.md` NFR-07 deployment | GitHub Pages | Itch.io via Butler |
| `tech-stack-decisions.md` Vite `base` | `'/EverCrest/'` | `'./'` (relative paths) |
| `tech-stack-decisions.md` CI deploy step | `peaceiris/actions-gh-pages@v4` | Butler CLI (`itchio/butler@v1` or curl-based) |
| `nfr-requirements.md` NFR-U1-OPS-04 GitHub Pages config | `public/_headers` file | `<meta http-equiv="Content-Security-Policy">` in `index.html` |
| `nfr-requirements.md` NFR-U1-SEC-01 CSP | `frame-ancestors 'none'` | `frame-ancestors 'self' itch.io https://*.itch.io https://*.itch.zone` |
| `nfr-requirements.md` NFR-U1-SEC-01 X-Frame-Options | `DENY` | REMOVED (incompatible with iframe hosting) |
| `nfr-requirements.md` Strict-Transport-Security | `max-age=31536000` | REMOVED (cannot set via meta; Itch.io provides HTTPS by default) |

These changes are reflected in the implementation during Code Generation. The original documents remain on disk as historical record; this Infrastructure Design document is now the authoritative source for these specific decisions.

---

## Updated CSP for Itch.io

```html
<!-- index.html -->
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  img-src 'self' data:;
  font-src 'self' https://fonts.gstatic.com;
  connect-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'none';
  frame-ancestors 'self' itch.io https://*.itch.io https://*.itch.zone;
">
```

**Security Compliance Note (SECURITY-04 deviation)**:
- HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy are header-only directives that cannot be set via `<meta http-equiv>`.
- These are outside our control on Itch.io hosting.
- **Documented trade-off**: We accept reduced header-based hardening in exchange for Itch.io's distribution benefits (community, discoverability, simple uploads).
- Migration path: If full header control becomes required, move to GitHub Pages + Cloudflare or Netlify; both offer custom HTTP headers.

---

## Itch.io Project Configuration

Once the project is created on Itch.io manually (one-time setup):

| Setting | Value |
|---|---|
| Project name | EverCrest |
| Project URL slug | `evercrest` |
| Classification | Game |
| Kind of project | HTML (playable in browser) |
| Pricing | Free (or pay-what-you-want, your choice) |
| Visibility | Restricted (private) until v1.0 launch, then Public |
| Frame size | 1280 x 720 (matches our Phaser canvas) |
| Mobile friendly | No (desktop-first; touch input not in v1.0 scope) |
| Generates app data | Yes (uses localStorage) |
| Embedding | Allow embedding on other sites (Itch.io default) |

---

## GitHub Secrets Required

| Secret Name | Purpose | Where to Get |
|---|---|---|
| `BUTLER_API_KEY` | Authenticates `butler push` in CI | https://itch.io/user/settings/api-keys |

Set via: `GitHub Repo → Settings → Secrets and variables → Actions → New repository secret`

---

## CI/CD Workflow Updates

The GitHub Actions workflow from `tech-stack-decisions.md` is updated as follows:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build-test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npm run format:check
      - run: npm run test:coverage
      - run: npm audit --audit-level=high
      - run: npm run build
      - name: Upload build artifact
        uses: actions/upload-artifact@v4
        with:
          name: evercrest-build-${{ github.sha }}
          path: dist/
          retention-days: 90

  deploy:
    needs: build-test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run build

      - name: Install Butler
        run: |
          curl -L -o butler.zip https://broth.itch.zone/butler/linux-amd64/LATEST/archive/default
          unzip butler.zip
          chmod +x butler
          ./butler -V

      - name: Push to Itch.io
        env:
          BUTLER_API_KEY: ${{ secrets.BUTLER_API_KEY }}
        run: |
          ./butler push dist/ <itchio-username>/evercrest:html5 \
            --userversion-file dist/version.txt
```

**`version.txt`**: Generated during the build step from the GitHub commit SHA:
```
echo "${GITHUB_SHA:0:7}-$(date -u +%Y%m%d-%H%M%S)" > dist/version.txt
```

This gives every deploy a unique versioned identifier visible in Butler's upload history.

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Itch.io quota exceeded | Low | Medium | Free tier limit is 1 GB; we're well under at ~30 MB |
| Butler API breakage | Low | Medium | Butler is stable, maintained by Itch.io; CI failure is recoverable |
| Itch.io subdomain change | Very Low | High (player saves lost) | None — accept risk; document for player community |
| Iframe sandbox restrictions block features | Medium | Variable | Test all features inside Itch.io iframe; some browser APIs may be blocked |
| Reduced security header coverage vs GH Pages | Known | Low | Documented trade-off; meta CSP covers the most important policies |
| BUTLER_API_KEY leak | Low | Medium | Stored as GitHub Secret; rotated if compromised |

---

## Operational Procedures

### Initial Setup (one-time)
1. Create Itch.io account
2. Create the EverCrest project on Itch.io (manual web form)
3. Generate Butler API key from Itch.io settings
4. Add `BUTLER_API_KEY` as GitHub Secret
5. Update CI workflow with Itch.io username/project slug
6. First merge to `main` triggers the deploy

### Regular Operations
- Develop locally with `npm run dev`
- Open PR → CI runs (build + test only; no deploy)
- Merge to `main` → CI runs build + test + deploy
- View live game at `https://<user>.itch.io/evercrest`

### Incident Response
- **Game broken on Itch.io**: Use Butler to push a previous good build, or revert the merge in GitHub (auto-redeploys)
- **CI failing**: Inspect logs; common issue is dependency vulnerability (`npm audit`); update package + retry
- **Player reports bug**: Player provides browser, version, and (if they accessed it via Ctrl+Shift+D) the diagnostic log export

### Rollback Procedure
1. Identify last known good commit SHA from GitHub
2. `git revert <bad-commit>` and push → triggers fresh deploy
3. OR: From a local checkout of the good commit, run `npm run build && butler push dist/ <user>/evercrest:html5`
