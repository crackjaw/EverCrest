# Unit 4 — Code Generation Summary

Unit 4 (Combat System) generation completed. All 19 steps in `aidlc-docs/construction/plans/unit-4-combat-code-generation-plan.md` executed.

## Created Files

### Domain Types (Step 1)
- `src/data/types/CombatState.ts` (CombatState + ActiveCast + SerializedCombatState)
- `src/data/types/AutomationState.ts` (AutomationState + AutomationAbilityIds + AutomationAbilityDefinition)
- `src/data/types/DamageEvent.ts`

### Schema + Data (Step 2)
- `src/data/schemas/AutomationAbilities.schema.ts`
- `public/data/automation-abilities.json` (6 abilities)

### Combat Subsystem (Steps 5, 7, 8, 9)
- `src/systems/combat/Formulas.ts` (7 pure functions per COMBAT-01 to COMBAT-06 + COMBAT-10)
- `src/systems/combat/CombatTelemetry.ts` (FIFO ring buffer, 100 entries)
- `src/systems/combat/AutomationSystem.ts` (AP management + purchase + camp script + automation tick)
- `src/systems/combat/CombatEngine.ts` (250ms tick loop with pause/resume; integrates with CharacterSystem + WorldSystem)

### Phaser Scene (Step 10)
- `src/scenes/CombatScene.ts` (on-demand visuals + IN COMBAT indicator)

### Unit Tests (Steps 14-16)
- `tests/unit/systems/combat/Formulas.test.ts`
- `tests/unit/systems/combat/CombatTelemetry.test.ts`
- `tests/unit/systems/combat/AutomationSystem.test.ts`
- `tests/unit/systems/combat/CombatEngine.lifecycle.test.ts`
- `tests/unit/systems/combat/CombatEngine.swing.test.ts`
- `tests/unit/systems/combat/CombatEngine.spell.test.ts`

### PBT Tests (Step 17)
- `tests/pbt/CombatFormulas.pbt.test.ts` (500 runs for hit chance, mob hit chance, melee damage, spell damage, XP reward range + monotonic, apFromXP)
- `tests/pbt/BuffRefresh.pbt.test.ts` (100 runs)
- `tests/pbt/AutomationGuards.pbt.test.ts` (100 runs)

### Performance Benchmark (Step 18)
- `tests/perf/combat-tick.bench.ts` (NFR-U4-PERF-01 tracking)

## Modified Files

| File | Change |
|---|---|
| `src/data/types/SaveData.ts` | Typed `SerializedCombatState` + `SerializedAutomationState` |
| `src/data/types/index.ts` | Barrel exports for new types |
| `src/data/DataManager.ts` | Loads + validates `automation-abilities.json`; `getAutomationAbilities` + `getAutomationAbility` |
| `src/scenes/PreloadScene.ts` | Loads `automation-abilities.json` |
| `src/core/GameEvents.ts` | Added 8 events: SPELL_CAST_STARTED, SPELL_CAST_COMPLETED, COMBAT_STARTED, COMBAT_ENDED, DAMAGE_DEALT, AUTOMATION_ABILITY_PURCHASED, CAMP_SCRIPT_TOGGLED, SHOW_DEATH_MODAL |
| `src/systems/world/WorldSystem.ts` | `handleMobDeath` uses `calculateXPReward` from Formulas |
| `src/boot/GameManager.ts` | Instantiates CombatEngine + AutomationSystem; bidirectional setter wiring; `startWorld`/`stopWorld` now ticks combat too; dispose chain |
| `src/boot/main.ts` | Registered `CombatScene`; temporary SHOW_DEATH_MODAL subscriber with 10s safety auto-resume |

## File Count

- **New**: 9 source files + 6 unit tests + 3 PBT + 1 perf bench + 1 summary = **20 files**
- **Modified**: 8 files

## Story / Requirement Coverage

| Requirement / Pattern | Implementation |
|---|---|
| FR-04 Active → idle combat loop | `CombatEngine.combatTick` + `AutomationSystem.runAutomationTick` |
| FR-05a Per-weapon timing | `getWeaponDelayMs` reads ItemDefinition.damage.delayMs |
| FR-05a Hit/damage formulas | `Formulas.ts` (COMBAT-01 to COMBAT-04) |
| FR-05a XP from kills (level-diff scaling) | `Formulas.calculateXPReward` used by WorldSystem |
| FR-05a Spell casting (mana cost, cast time, cooldown) | `castSpell` + `completeSpellCast` |
| FR-05a Death penalty + recovery | `applyDeathPenalty` + SHOW_DEATH_MODAL event + main.ts subscriber |
| FR-05c AP system | AutomationSystem (1% XP conversion; 6 abilities) |
| Pattern CO-01 Tick order | combatTick: spell → automation → player swing → mob attack |
| Pattern CO-02/03 Pause | `pause()` / `resume()` idempotent; per-tick check at start |
| Pattern CO-04 DAMAGE_DEALT | New event with richer payload; coexists with COMBAT_HIT |
| Pattern CO-05/06 Visual effects | CombatScene damage numbers with x-jitter + auto-destroy tweens |
| Pattern CO-07 Bidirectional coupling | GameManager wires setters after construction |
| Pattern CO-08 Death modal | SHOW_DEATH_MODAL event + temporary main.ts subscriber |
| Pattern CO-09 Telemetry FIFO | CombatTelemetry; 100-entry cap |
| Pattern CO-10 XP utility | calculateXPReward in Formulas.ts; WorldSystem imports directly |
| Pattern CO-11 On-demand CombatScene | Registered in main.ts; not auto-launched |

## Verification Steps

```bash
npm install               # no new deps
npm run lint
npm run test              # all Unit 1-4 unit + PBT tests
npm run build             # zero TS errors
npm run dev               # MainMenu loads; CharacterCreator works; combat ticks fire when engaged
vitest bench tests/perf/  # combat-tick.bench.ts + world-tick.bench.ts + equip.bench.ts
```

## Outstanding for Unit 5+ Integration

- **Unit 5 UIManager**: replace the temporary `main.ts` SHOW_DEATH_MODAL subscriber with the death modal owned by UIManager (Pattern CO-08)
- **Unit 5 Action Bar**: replace the placeholder "IN COMBAT" indicator in CombatScene with the full action bar UI (9 memorized spell slots)
- **Unit 5 GameScene**: wire `worldSystem.startTick()` + `combatEngine.startTick()` via `GameManager.startWorld()` in GameScene.create()
- **Unit 5 Target Window + Buff Bar**: subscribe to combat events; render mob HP + buffs from CharacterSystem.getActiveBuffs()
- **Unit 6 Persistence**: subscribe to `SAVE_REQUESTED` with 2s debounce; serialize/deserialize CombatState + AutomationState
- **Unit 7 Prestige**: subscribe to combat history (`getRecentCombats()`) for Plane of Time boss-defeat detection
