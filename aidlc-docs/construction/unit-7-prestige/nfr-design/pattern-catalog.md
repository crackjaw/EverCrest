# Unit 7 (Prestige System) — Pattern Catalog

Patterns referenced by Code Generation. Each has a stable ID (`PRE-P-XX`), purpose, sketch, and invariants.

---

## PRE-P-01: Staging-Object Atomic Ascend

**Purpose**: Guarantee ascend either fully commits or leaves all state untouched.

**Sketch**: build a staging object with new prestige state values; reset subsystems first (each is internally atomic); then `Object.assign(this.gameState.prestige, staged)` in a single synchronous block.

**Invariants**:
- No prestige state change visible if any subsystem reset throws (subsystems reset before commit)
- The staging object is the only thing computed in the "tentative" phase
- Once `Object.assign` runs, ascend is committed

---

## PRE-P-02: Single-Flag Deferred Application

**Purpose**: Defer cache invalidation when purchase happens during combat.

**Sketch**: `effectsDirty: boolean` field on PrestigeSystem. Set to true on mid-combat purchase. On `COMBAT_ENDED` subscription (set up at `start()`), if dirty → invalidate + apply + clear.

**Invariants**:
- Multiple mid-combat purchases collapse into a single post-combat recompute
- Out-of-combat purchases skip the deferral
- `effectsDirty` is session-ephemeral (not serialized)

---

## PRE-P-03: Static Frozen Node Registry

**Purpose**: Skill tree definitions are static; evaluate once at module load.

**Sketch**:
```typescript
export const PRESTIGE_NODES: readonly PrestigeBonusNode[] = Object.freeze((() => {
  const nodes = [];
  for (const category of PRESTIGE_BONUS_CATEGORIES) {
    for (let tier = 1; tier <= 10; tier++) {
      nodes.push({ id: `${category}_${tier}`, ... });
    }
  }
  return nodes;
})());
```

**Invariants**:
- Frozen at load (`Object.freeze`); mutation attempts throw in strict mode
- DAG self-check runs in dev mode only

---

## PRE-P-04: Null-Lazy Effects Cache

**Purpose**: O(1) read for hot-path stat reads.

**Sketch**:
```typescript
private cachedEffects: PrestigeBonusEffects | null = null;

getEffects(): PrestigeBonusEffects {
  if (this.cachedEffects == null) this.cachedEffects = this.computeEffects();
  return this.cachedEffects;
}

private invalidateEffects(): void { this.cachedEffects = null; }
```

**Invariants**:
- Same object instance returned until invalidation
- Invalidation only on purchase / ascend / save-load
- Cache rebuild is < 1 µs (4 field reads + arithmetic)

---

## PRE-P-05: Event-Driven Toolbar Reveal

**Purpose**: Reveal the prestige button reactively when threshold is reached.

**Sketch**:
```typescript
this.subscribe(GameEvent.PRESTIGE_THRESHOLD_REACHED, () => this.revealPrestigeButton());

private revealPrestigeButton(): void {
  this.prestigeButtonEl.style.display = '';
  this.prestigeButtonEl.classList.add('prestige-reveal-anim');
  setTimeout(() => this.prestigeButtonEl.classList.add('prestige-glow-pulse'), 400);
  setTimeout(() => this.prestigeButtonEl.classList.remove('prestige-glow-pulse'), 2_200);
}
```

**Invariants**:
- Reveal is idempotent (no-op if already visible)
- Subscription cleared on Toolbar dispose
- On boot from a save already at threshold, Toolbar checks proactively and reveals without waiting for an event

---

## PRE-P-06: No Title Memoization

**Purpose**: Document the deliberate decision to NOT memoize `fullTitledName`.

**Rule**: don't cache. Sub-microsecond string concat invoked only on panel re-render.

---

## PRE-P-07: Migration in Dedicated File

**Purpose**: Isolate `v1ToV2` for direct unit + PBT testing.

**Sketch**:
```typescript
// src/utils/migrations/v1ToV2.ts
export const v1ToV2: MigrationFn = (input) => {
  const state = (input.state as Record<string, unknown>) ?? {};
  return { ...input, state: { ...state, prestige: emptyPrestigeState() } };
};
```

**Invariants**:
- Pure function (no I/O, no Date.now)
- Returns a new object (no input mutation)
- Idempotent on already-v2 input (no-op if `state.prestige` already populated)

---

## PRE-P-08: Constructor + Setter Dependency Injection

**Purpose**: Wire system-level dependencies through GameManager without circular constructors.

**Sketch**:
```typescript
constructor(eventBus, gameState, characterSystem, worldSystem, automationSystem, phaserGame) { super(eventBus); ... }
```

For two-way coupling with CharacterSystem (which calls `prestigeSystem.getEffects()`):
- CharacterSystem gets `setPrestigeSystem(ps)` setter, wired in GameManager AFTER both are constructed

**Invariants**:
- No constructor cycle
- Setter wiring is one-line and centralized

---

## PRE-P-09: Per-Phrase Cutscene Tweens

**Purpose**: 3 fade-in phrases with ESC skip via tween cancellation.

**Sketch**:
```typescript
private activeTweens: Phaser.Tweens.Tween[] = [];

phrases.forEach((text, i) => {
  const t = this.tweens.add({ targets: textObj, alpha: { from: 0, to: 1 }, duration: 800, delay: i * 1_000, hold: 200 });
  this.activeTweens.push(t);
});

skip(): void {
  this.activeTweens.forEach((t) => t.stop());
  this.activeTweens = [];
  this.exit();
}
```

**Invariants**:
- Each phrase is independently cancellable
- `skip()` is idempotent (empty array after first call)
- Scene transition happens on either auto-completion at 3 s OR ESC skip

---

## PRE-P-10: Save Before Cutscene

**Purpose**: Eliminate progress-loss risk if user closes tab during the 3 s cutscene.

**Sketch**: `ascend()` emits `SAVE_REQUESTED` immediately after `Object.assign` commits the staged state, BEFORE `phaserGame.scene.start('PrestigeAscensionScene')`.

**Invariants**:
- Save fires before any async scene transition
- Unit 6 debounced save catches the request; flushSync on beforeunload backs it up if the user closes during cutscene
- Cutscene runs concurrently with the debounced save; no perf interaction

---

## Cross-References

| Pattern | Used by |
|---|---|
| PRE-P-01 | PrestigeSystem.ascend |
| PRE-P-02 | PrestigeSystem.purchaseNode, COMBAT_ENDED handler |
| PRE-P-03 | PrestigeNodes module |
| PRE-P-04 | PrestigeSystem.getEffects |
| PRE-P-05 | Toolbar.revealPrestigeButton |
| PRE-P-06 | CharacterSheetPanel render |
| PRE-P-07 | SaveMigrator + v1ToV2 file |
| PRE-P-08 | PrestigeSystem constructor + GameManager wiring |
| PRE-P-09 | PrestigeAscensionScene |
| PRE-P-10 | PrestigeSystem.ascend (final SAVE_REQUESTED emit) |
