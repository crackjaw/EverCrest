# Unit 7 (Prestige System) — Non-Functional Requirements

## Scope

Unit 7 inherits the global baseline from Units 1–6 (security, accessibility, browser support, build, base PBT discipline) and adds prestige-specific requirements covering ascension latency, telemetry, combat-stability, migration testing, and observability.

Refinements below take precedence over earlier units where they conflict (notably Unit 7's deferred-during-combat hot-application refines FD rule PRE-14).

---

## Performance

### NFR-U7-PERF-01: Ascension Sync Latency (Q1 = B)
The synchronous portion of `PrestigeSystem.ascend()` — shard award → state mutations across CharacterSystem + InventorySystem + WorldSystem + AutomationSystem + PrestigeState + effect recompute — MUST complete in **< 100 ms p99**, excluding the POP cutscene wait and the subsequent debounced save.

| Stage | Budget |
|---|---|
| Shard award + counter increment | < 1 ms |
| `CharacterSystem.resetToInitial()` | < 20 ms |
| `InventorySystem.resetEquipmentAndContainers()` + starter kit apply | < 30 ms |
| `WorldSystem` zone reset | < 10 ms |
| `AutomationSystem` reset | < 5 ms |
| `PrestigeSystem.recomputeEffects()` + cache update | < 5 ms |
| Scene transition to PrestigeAscensionScene | < 30 ms |

Verification: a unit test with `performance.now()` asserts the sync portion of `ascend()` returns under 100 ms on a representative state.

---

### NFR-U7-PERF-02: POP Cutscene Cadence (Q2 = A)
The PrestigeAscensionScene runs **fixed 3 s** total: three text phrases at 1 s each, each with an 800 ms fade-in followed by a 200 ms hold. ESC at any time skips the remaining phrases and transitions immediately to GameScene.

Frame budget: cutscene must hold 60 FPS on target hardware. Fade-ins use Phaser's GPU-accelerated alpha tweens.

**No reduced-motion compression** in v1.0 (FD locked option A). If accessibility feedback indicates a need, this can be revisited in v1.1.

---

### NFR-U7-PERF-03: Effects Cache Hit Path (Q3 = A)
`PrestigeBonusEffects` MUST be cached in `PrestigeSystem` and exposed via `getEffects(): PrestigeBonusEffects`. Cache invalidation triggers:
- `purchaseNode` succeeds
- `ascend` completes
- Save load (rebuild from loaded prestigeState)

Combat hot-path callers (`CharacterSystem.getEffectiveStat`, `gainXp`, `AutomationSystem.awardAp`) read from the cache — single object dereference, no per-call arithmetic over 4 bonus categories.

---

### NFR-U7-PERF-04: Toolbar Reveal Animation (Q6 = B)
The prestige button reveal animation uses **JS-driven** sequencing for finer control:
1. Fade-in opacity 0 → 1 over 400 ms
2. Glow pulse (3 cycles of CSS `box-shadow` toggle via setTimeout chain) over 1.8 s
3. Stable state

Total reveal cost: < 5 ms JS execution time across the sequence (each step is a single property assignment). Browser handles paint at 60 FPS.

---

## Stability

### NFR-U7-STAB-01: Deferred Effect Application During Combat (Q9 = B)
**REFINES FD rule PRE-14.**

When `purchaseNode` succeeds while `combatState.inCombat === true`:
1. `prestigeState` updates immediately (shard balance + purchasedNodeIds + bonusTiers)
2. Effects cache is NOT invalidated
3. UI shows the purchase as committed but with a "Will apply after combat" badge
4. `PrestigeSystem` subscribes to `COMBAT_ENDED` (one-shot) — on fire, invalidates cache and runs `recomputeEffectiveStats()`

When `purchaseNode` succeeds while `combatState.inCombat === false`:
1. Effects cache invalidated immediately
2. `recomputeEffectiveStats()` runs synchronously
3. UI shows the purchase as live

**Rationale**: prevents mid-tick stat changes that could destabilize damage calculations or break test invariants. Trade-off: a small mid-combat purchase delay is acceptable; players already pause to spend shards typically.

---

### NFR-U7-STAB-02: Ascension Atomicity
`PrestigeSystem.ascend()` MUST either:
- Complete all state mutations + emit `PRESTIGE_ASCENDED` + transition to POP scene, OR
- On any internal exception, roll back PrestigeState changes, log `error`, and return `fail`.

There is no "half-ascended" state. State mutations are buffered locally before being committed atomically as the final step.

---

## Integrity

### NFR-U7-INT-01: Save Version Bump to 2
`CURRENT_SAVE_VERSION` advances from 1 to 2. Migration entry `SaveMigrator.MIGRATIONS[1]` injects `emptyPrestigeState()` into legacy v1 saves' `state.prestige`. Existing snapshot test (Unit 6 SaveVersioning) fires CI failure unless the version is bumped — this is the test's first real use.

### NFR-U7-INT-02: Prestige Schema Validation
PrestigeStateSchema (new Zod schema) integrated into SaveDataSchema. All five fields validated: ascensionCount (non-negative int), planarShards (non-negative int), lifetimeShardsEarned (non-negative int), bonusTiers (record of category → int 0–10), purchasedNodeIds (array of strings matching node-id pattern), highestLevelReached (positive int).

### NFR-U7-INT-03: Cost Formula Determinism
`nodeCost(tier)` is pure. Same input → same output. PBT-asserted (NFR-U7-TEST-02).

### NFR-U7-INT-04: Prerequisite Graph Acyclicity
The skill tree prerequisite graph MUST be a DAG. A startup self-check validates this when `PrestigeSystem.start()` runs in dev mode; a cycle throws immediately. Production mode skips the check (assumed correct).

---

## Observability

### NFR-U7-OBS-01: Logging (Q8 = B)

| Event | Level |
|---|---|
| `ascend` success | `info` |
| `PRESTIGE_THRESHOLD_REACHED` (first time per life) | `info` |
| `purchaseNode` attempt (including rejections) | `debug` |
| `purchaseNode` success | `debug` |
| Ascension save failure | `error` |
| Migration v1→v2 fired | `info` |

Structured payloads: `{ ascensionCount, planarShards, level, nodeId?, reason? }`.

### NFR-U7-OBS-02: Telemetry Counters (Q7 = B)
PrestigeSystem MUST expose runtime counters via `getTelemetry(): PrestigeTelemetry`:

```typescript
interface PrestigeTelemetry {
  ascensionCount: number;              // from prestigeState (persistent)
  lifetimeShardsEarned: number;        // from prestigeState (persistent)
  purchasedNodeCount: number;          // derived from prestigeState.purchasedNodeIds.length
  highestSingleAscensionYield: number; // session-ephemeral
  msSinceLastAscension: number | null; // session-ephemeral
}
```

The two session-ephemeral fields reset on PrestigeSystem startup; not serialized.

---

## Testing

### NFR-U7-TEST-01: Unit Coverage (Q10 = B)
- Lines: ≥ 85 % (relaxed from Unit 6's 90 % to accommodate the cutscene scene)
- Branches: ≥ 80 %

Critical paths requiring explicit tests:
- `nodeCost` formula for every tier 1–10
- `titleForAscensionCount` for 0, 1, 2, 5, 10, 999
- `PrestigeSystem.ascend()` returns shard award; state mutations correct; world preserved
- `PrestigeSystem.purchaseNode` — accept happy path; reject (already_owned, prerequisite_unmet, insufficient_shards)
- `PrestigeSystem.purchaseNode` mid-combat — effects deferred, applied on `COMBAT_ENDED`
- `computeEffects` → fed to CharacterSystem/AutomationSystem
- v1→v2 migration injects `emptyPrestigeState()`

### NFR-U7-TEST-02: PBT (Q4 = A)
Default 100 runs per property:
- `tests/pbt/PrestigeCostCurve.pbt.test.ts` — `nodeCost(tier)` monotonically non-decreasing; tier ≤ 5 → linear; tier > 5 → exponential pattern
- `tests/pbt/PrestigeTitle.pbt.test.ts` — `titleForAscensionCount(n)` deterministic; never empty for n ≥ 1
- `tests/pbt/PrestigeMigration.pbt.test.ts` (Q5 = B) — random v1-shape saves migrate to valid v2 with `prestige = emptyPrestigeState()`

### NFR-U7-TEST-03: Migration Fixture (Q5 = B — Fixture + PBT)
- `tests/fixtures/saves/v1_sample.json` — hand-crafted v1 save fixture
- `tests/unit/persistence/SaveMigrator.v1ToV2.test.ts` — fixture round-trip + assertions on resulting v2 shape
- The PBT above complements with random v1 inputs

### NFR-U7-TEST-04: E2E Ascension Flow
`tests/e2e/prestige-ascension.spec.ts`:
- Boot with a pre-seeded localStorage save at level 50
- Click prestige toolbar button
- Click Ascend
- Observe POP cutscene
- After cutscene, character is level 1 in surefall_glade with prestigeState.ascensionCount = 1

---

## Security (Inherits Unit 1)

### NFR-U7-SEC-01: No External Surface
Prestige is fully local. No network calls, no shared state, no auth. CSP unchanged.

### NFR-U7-SEC-02: Cost Validation
All `purchaseNode` validations (shards, prereqs, ownership) MUST run against the canonical PrestigeState in memory — never against UI-supplied values. Trust boundary: UI sends node ID only; system validates everything.

---

## Accessibility (Inherits Unit 1 NFR-06)

### NFR-U7-A11Y-01: PrestigePanel
- Skill tree nodes are keyboard-navigable (arrow keys + Enter to purchase)
- Each node has `aria-label`: "Stat Bonus tier 3 — cost 3 shards — owned" or similar
- Locked nodes use `aria-disabled="true"` and `tabindex="-1"`
- Color-coded states (owned/affordable/locked) supplemented with text labels and iconography (not color alone)

### NFR-U7-A11Y-02: PrestigeAscensionScene
- Cutscene text rendered with sufficient contrast (≥ 4.5:1)
- ESC key universally skips
- No flashing or strobing effects (epileptic safety)
- Screen reader hint: polite aria-live announces "Ascending" on scene entry

---

## Browser Compatibility (Inherits Unit 1)
All Unit 7 features use baseline APIs already in use by Units 1–6. No new browser requirements.

---

## NFR Summary Table

| ID | Concern | Target |
|---|---|---|
| NFR-U7-PERF-01 | Ascend sync | < 100 ms p99 |
| NFR-U7-PERF-02 | POP cutscene | Fixed 3 s, ESC skip, 60 FPS |
| NFR-U7-PERF-03 | Effects cache | One dereference per combat-stat read |
| NFR-U7-PERF-04 | Toolbar reveal | JS-driven; < 5 ms JS time |
| NFR-U7-STAB-01 | Combat-deferred effects | Apply on COMBAT_ENDED |
| NFR-U7-STAB-02 | Ascend atomicity | All-or-nothing |
| NFR-U7-INT-01 | Save version bump | 1 → 2 with migration |
| NFR-U7-INT-02 | Prestige schema | Zod sub-schema |
| NFR-U7-INT-03 | Cost determinism | Pure fn |
| NFR-U7-INT-04 | Prereq DAG | Dev-mode startup check |
| NFR-U7-OBS-01 | Logging | debug purchases; info ascend + threshold |
| NFR-U7-OBS-02 | Telemetry | 5 counters (3 persistent + 2 session) |
| NFR-U7-TEST-01 | Coverage | ≥ 85 % lines |
| NFR-U7-TEST-02 | PBT | 100 runs, 3 properties |
| NFR-U7-TEST-03 | Migration fixture | v1 sample + fixture test + PBT |
| NFR-U7-TEST-04 | E2E | Full ascension cycle |
| NFR-U7-SEC-01 | No external | Inherited |
| NFR-U7-SEC-02 | Cost validation | UI sends node ID only |
| NFR-U7-A11Y-01 | Skill tree | Keyboard + aria-labels + non-color cues |
| NFR-U7-A11Y-02 | Cutscene | ESC skip + no strobing + contrast |

---

## Extension Compliance Summary

### Security Baseline

| Rule | Status | Notes |
|---|---|---|
| SECURITY-01 (no eval) | Compliant | No dynamic code |
| SECURITY-02 (CSP) | Inherited | |
| SECURITY-03 (input validation) | Compliant | NFR-U7-SEC-02 |
| SECURITY-04 (output encoding) | Compliant | Title is plain text; rendered via textContent (not innerHTML) |
| SECURITY-05 (no secrets) | Compliant | |
| SECURITY-06 to 11 | N/A | No new deps, no auth, no external endpoints, no rate-limited surface |
| SECURITY-12 (logging hygiene) | Compliant | NFR-U7-OBS-01; no PII |
| SECURITY-13 (error handling) | Compliant | Result type |
| SECURITY-14 (file uploads) | N/A | No upload surface in Unit 7 |
| SECURITY-15 (deserialization) | Compliant | Zod gate via Unit 6 SaveDataSchema |

### Property-Based Testing

| Rule | Status | Notes |
|---|---|---|
| PBT-01 (default 100 runs) | Compliant | NFR-U7-TEST-02 |
| PBT-02 (combat 500 runs) | N/A | No combat formulas in Unit 7 |
| PBT-03 (loot 10K runs) | N/A | No probability sampling |
| PBT-04 (pure functions) | Compliant | nodeCost, titleForAscensionCount, computeEffects |
| PBT-05 (Result for failures) | Compliant | ascend, purchaseNode return Result |
| PBT-06 to PBT-10 | Compliant | fast-check defaults |

**Result**: all applicable rules compliant; no blocking findings.
