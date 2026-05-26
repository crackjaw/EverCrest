# Unit 4 — NFR Requirements

## Inherited from Units 1-3

All earlier NFRs apply: TypeScript strict, 60% coverage, fast-check PBT, OGG audio, no telemetry (external), CSP via meta tag, Itch.io hosting, debounced auto-save, ESLint, public source maps.

---

## Performance Requirements

### NFR-U4-PERF-01: Combat Tick Budget (Q1 = B)
A single combat-tick callback MUST complete in **< 5ms p99** on target hardware. The tick performs:
- Spell cast completion check
- Player melee swing (if due)
- Mob attack resolution (if due)
- Automation tick (if camp script active)

**Measured via**: `tests/perf/combat-tick.bench.ts` (Vitest `bench()`).

### NFR-U4-PERF-02: CombatScene Frame Budget (Q4 = B)
The CombatScene MUST maintain 60 FPS in the worst-case scenario:
- Multiple buff icons rendered (up to 10 active buffs)
- 3+ spell projectiles / particle effects active simultaneously
- Damage number tweens (up to 20 active)

**Measured via**: manual smoke test + Phaser's `actualFps` tracked in DebugPanel.

### NFR-U4-PERF-03: Combat Scheduler (Q3 = A)
The combat tick uses `setInterval(combatTick, 250)` owned by CombatEngine.
- Started/stopped via `GameManager.startWorld()` / `stopWorld()` (alongside WorldSystem)
- Continues across tab background (subject to browser throttling)
- Pauses (Q9 = C) while the death modal is visible — see NFR-U4-RESIL-02 below

---

## Architecture Refinements

### NFR-U4-ARCH-01: Pluggable Combat RNG (Q2 = A)
CombatEngine accepts an optional `random: () => number = Math.random` constructor parameter. Matches Unit 3 WorldSystem pattern. Tests inject seeded generators for deterministic combat sequences.

### NFR-U4-ARCH-02: Death Modal Tick Pause (Q9 = C)
CombatEngine exposes a `pause()` / `resume()` API. The death modal calls `pause()` on show and `resume()` on dismiss. While paused:
- `attackTick()` returns immediately
- `runAutomationTick()` is skipped
- Active spell casts and swing timers freeze (their `completesAt` / `nextSwingAt` values are absolute, so resuming creates a brief catch-up window — acceptable for v1.0)

```typescript
class CombatEngine {
  private paused = false;
  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
}
```

### NFR-U4-ARCH-03: Combat Telemetry (Q8 = A)
CombatEngine maintains a `CombatTelemetry` rolling buffer (last 100 combat sessions). Each entry captures:

```typescript
interface CombatTelemetryEntry {
  mobDefId: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  endReason: 'killed' | 'fled' | 'player_died';
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  hitsMissed: number;
  spellsCast: number;
}
```

Exposed via `getRecentCombats(): readonly CombatTelemetryEntry[]`. No UI in v1.0; the data is available for Unit 5 to render a "Combat Stats" panel post-launch.

### NFR-U4-ARCH-04: Zone Change Hard Reset (Q10 = A)
On `ZONE_CHANGED`, CombatEngine performs a full reset:
- `combatState.inCombat = false`
- `combatState.targetMobInstanceId = null`
- `combatState.activeCast = null`
- `combatState.nextSwingAt = 0`
- `this.mobLastSwingAt.clear()`

The telemetry buffer is **not** cleared (player retains combat history across zones).

---

## Persistence (Q7 = A)

### NFR-U4-PERS-01: Save Triggers from Combat
Only these combat events emit `SAVE_REQUESTED`:
- `AUTOMATION_ABILITY_PURCHASED`
- `CAMP_SCRIPT_TOGGLED`
- `COMBAT_PLAYER_DIED` (death modal flow)

NOT triggering save:
- Per-kill `COMBAT_MOB_DIED` (frequent; covered by 30s auto-save + level-up triggers)
- Per-hit `COMBAT_HIT` / `COMBAT_MISS` / `COMBAT_SPELL`

---

## Observability

### NFR-U4-OBS-01: Logging Verbosity (Q5 = A)
ALL combat events log at `Logger.debug()` (stripped in production):
- `COMBAT_HIT` / `COMBAT_MISS` / `COMBAT_SPELL` → debug
- `SPELL_CAST_STARTED` / `SPELL_CAST_COMPLETED` → debug
- `COMBAT_STARTED` / `COMBAT_ENDED` → debug

Notable exceptions still log at higher levels:
- `COMBAT_PLAYER_DIED` → `Logger.warn` (Unit 2 already does this)
- Automation ability purchase → `Logger.info` (Unit 4's own log; rare event)

### NFR-U4-OBS-02: Combat Telemetry as Implicit Logging
The rolling telemetry buffer (NFR-U4-ARCH-03) is a structured log of combats — separate from the Logger ring buffer. The DebugPanel could render both side-by-side in a future iteration.

---

## Testing Requirements

### NFR-U4-TEST-01: PBT Density (Q6 = A)
- Combat-critical formulas (hit chance, melee damage, spell damage, XP reward): **500 runs**
- Other PBTs (refresh policy, automation purchase guards): **100 runs**

### NFR-U4-TEST-02: Required Properties (PBT-01)
| Component | Property | numRuns |
|---|---|---|
| `calculatePlayerHitChance` | result ∈ [0.10, 0.95]; monotonic in skill | 500 |
| `calculatePlayerHitChance` | monotonic non-increasing in AC | 500 |
| `calculateMeleeDamage` | result ≥ 1; mean increases with STR over 1000 rolls | 500 |
| `calculateSpellDamage` | result ≥ 1; mean increases with primary stat and level | 500 |
| `calculateXPReward` | multiplier ∈ [0.5, 2.5]; monotonic in (mobLevel - playerLevel) | 500 |
| `applyBuffWithRefresh` | after N applications, exactly 1 buff per spellId | 100 |
| `apFromXP` | apEarned = floor(xp * 0.01); never > xp/100 | 100 |
| `purchaseAbility` | rejects when prerequisites missing | 100 |
| Camp script invariant | active implies all 4 abilities owned | 100 |

### NFR-U4-TEST-03: Coverage
60% line coverage still enforced. CombatEngine, AutomationSystem, and Formulas are in scope.

---

## Resilience Requirements

### NFR-U4-RESIL-01: Combat Tick Error Isolation
Each combat sub-operation (spell completion, player swing, mob attack, automation tick) is independently try/catch'd. A failure in one does not abort the whole tick. Matches Unit 3's `WO-01` pattern.

### NFR-U4-RESIL-02: Pause / Resume Idempotence
`pause()` is idempotent: calling it twice has no effect. `resume()` is idempotent. Both are safe to call from any context (UI button handlers, lifecycle callbacks).

### NFR-U4-RESIL-03: Death Recovery
If the death modal fails to render (e.g., DOM error), CombatEngine's `pause` state must NOT leak: a fallback timer (10 seconds) auto-resumes the game and logs an error. This prevents the player getting stuck in a paused state.

---

## Security Compliance Summary (Unit 4 Additions)

| Rule | Status |
|---|---|
| SECURITY-05 (Input Validation) | COMPLIANT — `purchaseAbility` validates prereqs + level + AP balance; `castSpell` validates slot bounds + cooldowns |
| SECURITY-13 (Data Integrity) | COMPLIANT — BuffInstance IDs are RFC 4122 v4 UUIDs |
| SECURITY-15 (Exception Handling) | COMPLIANT — per-op try/catch in tick; Result types for fallible ops |

---

## PBT Compliance Summary (Unit 4)

| Rule | Status |
|---|---|
| PBT-01 Identification | COMPLIANT — 9 properties documented in NFR-U4-TEST-02 |
| PBT-02 Round-trip | COMPLIANT — `applyBuffWithRefresh` round-trip preserves single-buff invariant |
| PBT-03 Invariants | COMPLIANT — hit chance bounds, damage non-negative, XP multiplier clamped |
| PBT-04 Idempotency | COMPLIANT — `pause`/`resume` idempotent; `toggleCampScript` idempotent over even calls |
| PBT-07 Generator quality | COMPLIANT — typed generators for stat ranges, mob levels |
| PBT-08 Reproducibility | COMPLIANT — pluggable RNG (NFR-U4-ARCH-01) |
| PBT-09 Framework | COMPLIANT — fast-check 3 (Unit 1) |
| PBT-10 Complementary | COMPLIANT — example-based unit tests alongside PBT for every formula |
