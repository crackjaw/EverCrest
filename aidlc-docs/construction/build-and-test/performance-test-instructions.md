# EverCrest — Performance Test Instructions

## Scope

Per Unit 6 (NFR-U6-PERF-04) and Unit 7 (NFR-U7-PERF-01) a non-blocking perf benchmark is shipped. Targets summarized:

| Operation | Target | Unit |
|---|---|---|
| Save write (full pipeline) | < 100 ms p99 | U6 |
| Sync save (cached) | < 50 ms | U6 |
| Load + validate + migrate | < 500 ms p99 | U6 |
| Ascension (sync portion) | < 100 ms p99 | U7 |
| Panel drag at 60 FPS | < 16.6 ms/frame | U5 |
| Combat tick | < 250 ms (full tick budget) | U4 |
| Game frame | ≥ 30 FPS sustained, ≥ 60 FPS ideal | U1 |

---

## Run Commands

### Bench Harness (Vitest bench)

```bash
npm run bench
```

This invokes `vitest bench --run` (added in Unit 6 to `package.json`). Reports p50/p95/p99 over 100 iterations for each declared benchmark.

Output:
```
✓ tests/perf/save-load.bench.ts > SaveCryptoUtil.sha256Hex (large payload)
  100 ops    p50: 2.1ms   p95: 3.4ms   p99: 4.8ms
...
```

### Per-Unit Benchmarks

| Bench File | What |
|---|---|
| `tests/perf/save-load.bench.ts` | 5 benches: digest, build, write, read, validate |

Additional bench files may be added in `tests/perf/` for combat-tick and panel-drag measurements when needed.

---

## Manual Verification (Browser)

For frame-rate and interaction-feel measurements, use the browser DevTools Performance panel:

1. `npm run build && npm run preview`
2. Open `http://localhost:4173`
3. Create a character, engage combat, drag panels, ascend
4. Record a Performance trace covering each scenario
5. Inspect main-thread time, layout shifts, paint events

**Acceptance**: no scenario produces a sustained main-thread block > 50 ms during interactive use (avoids INP regression).

---

## What is and is NOT Tested by `npm run bench`

**Included** (`tests/perf/save-load.bench.ts`):
- Web Crypto SHA-256 cost
- SaveBuilder.build over an empty GameState
- localStorage write/read at 50 KB payload
- Zod SaveDataSchema.safeParse for small payload

**Not yet automated** (deferred to v1.1):
- Combat tick latency under load (many mobs / heavy automation)
- Panel drag frame timing (use browser-level performance trace)
- Full PrestigeSystem.ascend latency (a sync test exists in `PrestigeSystem.test.ts` but is not a formal bench)
- Boot-to-first-paint measurement

For these, run the dev/preview server manually and record traces. If a regression is suspected, add a new bench file in `tests/perf/` mirroring the save-load harness structure.

---

## Perf Failure Triage

If `npm run bench` reports a p99 that violates a target:

1. **Capture the regression** — note the bench, current p99, and target
2. **Bisect via `git log` / `git bisect`** to find the introducing commit
3. **Profile in browser** — `npm run dev` + DevTools Performance to find the hot path
4. **Optimize** the identified function, NOT the test
5. **Re-run** `npm run bench` to confirm

Never raise the target to make the test pass without explicit team approval (documented in audit.md).

---

## CI Behavior

`npm run bench` is **non-blocking** in CI. The benchmark output is captured for trend analysis (a tracked regression triggers manual review, not a build failure). This matches NFR-U6-PERF-04 design.

For the merge gate, only `npm run build` and `npm test` and `npm run test:e2e` are required green. `npm run bench` runs in a follow-up step or scheduled cron.

---

## Future Bench Additions (Tracked)

- `combat-tick.bench.ts` — measure CombatEngine.tick under N mobs
- `panel-drag.bench.ts` — synthesized pointerdown/pointermove sequence and frame timing
- `boot.bench.ts` — DataManager.validateAllData + GameManager.initialize end-to-end
- `prestige-ascend.bench.ts` — PrestigeSystem.ascend full pipeline

These are not required for v1.0 ship but are recommended for v1.1 when feature scope stabilizes.
