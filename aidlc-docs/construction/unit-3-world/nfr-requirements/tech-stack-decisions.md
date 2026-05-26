# Unit 3 — Tech Stack Decisions

## No New Dependencies

Unit 3 adds **zero** new npm packages. All needs are met by:
- Browser-native `setInterval` (Q1)
- Browser-native `Math.random` (Q3 defaults; tests inject their own)
- Existing Unit 1+2 stack (Zod, Vitest, fast-check, etc.)

---

## Pluggable RNG Pattern (Q3 = A)

`WorldSystem`'s constructor signature:

```typescript
export class WorldSystem extends ServiceBase {
  constructor(
    eventBus: EventBus,
    state: GameState,
    data: DataManager,
    characterSystem: CharacterSystem,
    random: () => number = Math.random,
  )
}
```

**Default behavior**: `Math.random` (production)
**Test behavior**: inject a deterministic generator

```typescript
// Test helper:
function sequenceRng(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

// Or for true randomized PBT (10k loot probability test):
function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

The `mulberry32` helper lives in `tests/helpers/rng.ts` (test-only; not in production code).

---

## setInterval Lifetime Management

`WorldSystem.startTick()` is called from `GameScene.create()` after the world initializes:

```typescript
private intervalHandle: number | null = null;

startTick(): void {
  if (this.intervalHandle !== null) return;
  this.intervalHandle = window.setInterval(() => {
    try {
      this.tick();
    } catch (err) {
      Logger.error('World tick error', { error: String(err) });
    }
  }, WORLD_TICK_INTERVAL_MS);
}

stopTick(): void {
  if (this.intervalHandle !== null) {
    clearInterval(this.intervalHandle);
    this.intervalHandle = null;
  }
}

protected override onDispose(): void {
  this.stopTick();
}
```

Tests call `tick()` directly instead of waiting for the interval, so timing tests stay deterministic.

---

## Updated ZoneDefinition Schema (Q7 = A)

`src/data/schemas/ZoneDefinition.schema.ts` gains:

```typescript
export const ZoneDefinitionSchema = z.object({
  // ...existing fields...
  aggroIntervalMs: z.number().int().min(500).max(60000).optional(),
  aggroChancePerTick: z.number().min(0).max(1).optional(),
}).refine(...);
```

`zones.json` is not updated for v1.0 — all zones use defaults. The schema is additive (optional fields) so existing data continues to validate.

---

## Files Added

- `tests/helpers/rng.ts` (test-only helper for seedable RNG in PBTs)
- `tests/perf/world-tick.bench.ts` (NFR-U3-PERF-01 tracking)

## Files Modified

- `src/data/types/ZoneDefinition.ts` (+ optional `aggroIntervalMs`, `aggroChancePerTick`)
- `src/data/schemas/ZoneDefinition.schema.ts` (+ schema for above)

---

## Decisions Summary

| Concern | Decision |
|---|---|
| Tick scheduler | `setInterval` (1000ms) owned by WorldSystem; continues when tab backgrounded |
| Tick budget | <5ms p99 |
| RNG | Pluggable via constructor param; defaults to Math.random |
| Logging | Debug for routine spawn/despawn; info for engagement + rare loot |
| Memory | No explicit ceiling (~5 KB worst case) |
| PBT density | 10,000 iterations for loot probability; 100 elsewhere |
| Aggro tunability | Optional per-zone overrides; defaults for v1.0 |
| Save on kill | No — rely on existing triggers |
| New dependencies | None |
