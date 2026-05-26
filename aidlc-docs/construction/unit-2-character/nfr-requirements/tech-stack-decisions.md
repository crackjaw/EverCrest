# Unit 2 — Tech Stack Decisions

## No New Dependencies

Unit 2 adds **zero** new npm packages. All requirements are satisfied by browser APIs or existing Unit 1 dependencies.

| Need | Choice |
|---|---|
| Unique ID generation | Browser-native `crypto.randomUUID()` (NFR-U2-PERS-02 / Q3) |
| Runtime data validation | Existing Zod 3 (already pinned in Unit 1) |
| Property-based testing | Existing fast-check 3 (Unit 1) |
| Test runner | Existing Vitest 2 (Unit 1) with `bench()` API for perf measurement |

---

## New Internal Utility: IdGenerator

A thin wrapper around `crypto.randomUUID()` so we have a single point of entry that can be swapped in tests (deterministic IDs for snapshot-style assertions).

```typescript
// src/utils/IdGenerator.ts
export class IdGenerator {
  static newId(): string {
    return crypto.randomUUID();
  }
}
```

For tests that need deterministic IDs, Vitest's `vi.spyOn(IdGenerator, 'newId')` is used. No PRNG injection needed in production code.

---

## File Additions to Existing Unit 1 Surface

### `src/data/types/Enums.ts`
- `CharacterClassId` already defined; no change required to add classes (per Q5 answer A: pure JSON-driven). When new classes are added in future, this union expands.

### `src/data/types/ItemDefinition.ts`
- Adds optional `bagSlots?: number` field per NFR-U2-ARCH-01.

### `src/data/types/index.ts`
- Re-exports new `CharacterState` and `InventoryState` interfaces (added in Unit 2 Code Generation).

### `src/data/schemas/ItemDefinition.schema.ts`
- Adds optional `bagSlots: z.number().int().min(1).max(20).optional()` to the existing schema.
- Backwards compatible: existing `items.json` continues to validate.

---

## New Data File: `skill-tiers.json`

Per NFR-U2-ARCH-02, the SKILL_CAP_TIERS table moves from a TS const to data:

- `public/data/skill-tiers.json`
- New Zod schema `SkillTiersSchema` validates the file as `Record<CharacterClassId, Record<string, number>>` (positive integer multipliers)
- DataManager exposes `getSkillTiers(classId): Record<string, number>` and `getSkillCap(classId, skillId, level): number`

---

## Vitest `bench()` for Performance Tests

Vitest supports performance benchmarks via the `bench()` global. New file:

- `tests/perf/equip.bench.ts` — measures p50/p95/p99 of `CharacterSystem.equip()` against a controlled InventoryState fixture
- Vitest config update: add `benchmarks: { include: ['tests/perf/**/*.bench.ts'] }` to `vitest.config.ts` (separate run command: `vitest bench`)

CI does not block on perf budget (NFR-U2-PERF-01); the bench output is logged for trend tracking.

---

## Summary of Decisions

| Concern | Decision |
|---|---|
| ID generation | `crypto.randomUUID()` |
| Stat caching | None — always recompute |
| Bag capacity | Configurable via container items (8 top-level slots; each can hold a bag) |
| Class extensibility | Pure JSON — class defs in `classes.json`, skill tiers in `skill-tiers.json` |
| PBT density | 500 runs for combat-critical formulas; 100 elsewhere |
| Logging | Debug-level routine actions; info-level failures + level-ups |
| Equip perf | < 10ms p99 budget |
| New dependencies | None |
