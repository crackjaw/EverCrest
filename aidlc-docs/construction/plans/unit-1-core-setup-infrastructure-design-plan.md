# Unit 1 (Core Setup + Audio + Data) — Infrastructure Design Plan

## Plan Overview

EverCrest is a static client-side game; infrastructure is minimal (hosting + CI/CD). This plan locks in the few remaining infrastructure decisions before generating artifacts.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `infrastructure-design.md` — service inventory and operational topology
- [x] `deployment-architecture.md` — end-to-end deployment flow with diagram

---

## Infrastructure Questions

### Question 1 — GitHub Repository Setup
What's the repository visibility and naming?

A) Public repository, name `EverCrest` — open-source friendly; community can fork/contribute; aligns with public source maps decision
B) Private repository, name `EverCrest` — keep code private; GitHub Pages free tier still works on private repos as of 2023
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Hosting Platform
EverCrest is a static site. Where should it be hosted?

A) GitHub Pages (free; same provider as code; project URL `https://<user>.github.io/EverCrest/`)
B) GitHub Pages + Cloudflare proxy — adds Cloudflare in front for full HTTP header support (HSTS, custom CSP via Page Rules), DDoS protection, and analytics — requires custom domain
C) Other host (Netlify, Vercel, AWS S3+CloudFront — please describe after [Answer]: tag below)

[Answer]: C - Itch.io

---

### Question 3 — Custom Domain
Should the game use a custom domain?

A) No custom domain — `<user>.github.io/EverCrest/` is fine for v1.0
B) Yes, custom domain (please specify after [Answer]: tag below — e.g., `evercrest.example.com`)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Preview Deployments
Should pull requests get preview deployments to test changes before merging?

A) No preview deployments — only `main` deploys to production; reviewers test locally
B) Per-PR preview via Cloudflare Pages or similar — each PR gets a unique URL; auto-cleanup on merge
C) Per-PR preview via GitHub Pages branch — each PR pushes to a `gh-pages/pr-{number}` path on the same site
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Deployment Method
Which GitHub Actions deployment approach?

A) `peaceiris/actions-gh-pages` — established community action; pushes built artifact to `gh-pages` branch
B) GitHub's official `actions/deploy-pages` — newer first-party action; deploys directly via Pages API; supports environment protection rules
C) Other (please describe after [Answer]: tag below)

[Answer]: C - Package to upload to Itch.io

---

### Question 6 — Build Artifact Retention
GitHub Actions retains build artifacts. What retention policy?

A) Default (90 days) — GitHub default; sufficient for post-mortem investigation
B) Short (7 days) — minimize storage; rebuilds are cheap
C) Long (365 days) — useful for long-tail bug reports referencing specific deploys
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Disaster Recovery / Backup
What's the backup strategy for the deployed game?

A) Git history is sufficient — all source in GitHub; rebuild anytime; no separate backup
B) Mirror to a second remote (GitLab, Codeberg) — protects against GitHub account loss
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Asset Storage
Audio + sprite assets sit in the same repo as code. Should they?

A) Yes, all in one repo — simpler dev workflow; small enough to commit (lazy-loading limits initial download)
B) Use Git LFS for large binaries (audio especially) — keeps regular git history clean; requires LFS support on host
C) Separate asset CDN (e.g., assets hosted on a Cloudflare R2 bucket; game pulls from CDN URL) — best for large asset libraries
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Versioning / Release Strategy
How are releases tagged and tracked?

A) Continuous deployment — every merge to `main` deploys; no version tags; commit SHA serves as version identifier
B) Semantic versioning + GitHub Releases — manual `vX.Y.Z` tags; CHANGELOG.md; release notes per version
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 10 — Monitoring / Uptime
Should there be any external monitoring of the deployed site?

A) None — static site rarely "goes down"; GitHub Pages SLA is sufficient
B) Simple uptime check (UptimeRobot, Better Uptime free tier) — pings the site every 5 minutes; alerts if down
C) Other (please describe after [Answer]: tag below)

[Answer]: A
