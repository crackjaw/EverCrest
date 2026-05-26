# Unit 4 — Tech Stack Decisions

## No New Dependencies

Unit 4 adds **zero** new npm packages. All needs satisfied by Unit 1-3 stack plus browser-native APIs.

| Need | Choice |
|---|---|
| Pluggable RNG | Browser-native `Math.random` (default); tests inject via `mulberry32` from Unit 3 |
| Combat tick | Browser-native `setInterval` |
| Damage number animations | Phaser tweens (built-in) |
| Spell projectile effects | Phaser particles + tweens |
| Schema validation | Zod 3 (already pinned) |

---

## New Internal Components

### CombatEngine (`src/systems/combat/CombatEngine.ts`)
Main combat orchestrator. Wires into Unit 2 (CharacterSystem) and Unit 3 (WorldSystem) via setter injection.

### AutomationSystem (`src/systems/combat/AutomationSystem.ts`)
Separate service alongside CombatEngine. Owns `AutomationState`, AP earning subscription, ability purchase API, and the `runAutomationTick()` invoked by CombatEngine.

### CombatFormulas (`src/systems/combat/Formulas.ts`)
Pure formula functions (hit chance, damages, XP reward, AP from XP). PBT targets.

### CombatScene (`src/scenes/CombatScene.ts`)
Phaser scene rendering combat visuals + action bar (Q12 = B). Subscribes to combat events; no logic. Launched alongside GameScene when combat starts; ended when combat ends.

### DeathModal (`src/ui/overlays/DeathModal.ts`)
DOM overlay. Calls `combatEngine.pause()` on show, `resume()` on dismiss. Includes a 10-second safety auto-resume timer (NFR-U4-RESIL-03).

---

## New Data File

### `public/data/automation-abilities.json`
6 entries per COMBAT-11 table:

```json
[
  { "id": "auto_attack",  "name": "Auto-Attack",  "description": "...", "apCost": 10, "levelRequirement": 5,  "prerequisites": [] },
  { "id": "auto_pull",    "name": "Auto-Pull",    "description": "...", "apCost": 25, "levelRequirement": 10, "prerequisites": ["auto_attack"] },
  { "id": "auto_rest",    "name": "Auto-Rest",    "description": "...", "apCost": 25, "levelRequirement": 10, "prerequisites": [] },
  { "id": "auto_loot",    "name": "Auto-Loot",    "description": "...", "apCost": 15, "levelRequirement": 15, "prerequisites": [] },
  { "id": "auto_sell",    "name": "Auto-Sell",    "description": "...", "apCost": 25, "levelRequirement": 20, "prerequisites": ["auto_loot"] },
  { "id": "camp_script",  "name": "Camp Script",  "description": "...", "apCost": 75, "levelRequirement": 25, "prerequisites": ["auto_attack", "auto_pull", "auto_rest"] }
]
```

### `src/data/schemas/AutomationAbilities.schema.ts` (new Zod schema)
DataManager loads + validates at boot; exposes `getAutomationAbilities(): AutomationAbilityDefinition[]`.

---

## Files Modified from Units 1-3

| File | Change |
|---|---|
| `src/data/types/SaveData.ts` | `SerializedCombatState` + `SerializedAutomationState` (replace placeholders) |
| `src/data/types/index.ts` | barrel exports for new types |
| `src/core/GameEvents.ts` | add 6 new events (SPELL_CAST_STARTED, SPELL_CAST_COMPLETED, COMBAT_STARTED, COMBAT_ENDED, AUTOMATION_ABILITY_PURCHASED, CAMP_SCRIPT_TOGGLED) |
| `src/data/DataManager.ts` | load + validate `automation-abilities.json`; `getAutomationAbilities()` accessor |
| `src/scenes/PreloadScene.ts` | load `automation-abilities.json` |
| `src/boot/GameManager.ts` | instantiate `CombatEngine` + `AutomationSystem`; call `worldSystem.setCombatEngine(combatEngine)` |
| `src/systems/world/WorldSystem.ts` | `handleMobDeath` calls `combatEngine.calculateXPReward(mobLevel, playerLevel, baseXP)` before passing to character (COMBAT-05) |

---

## Files Added

- `src/systems/combat/CombatEngine.ts`
- `src/systems/combat/AutomationSystem.ts`
- `src/systems/combat/Formulas.ts`
- `src/systems/combat/CombatTelemetry.ts` (rolling buffer)
- `src/scenes/CombatScene.ts`
- `src/ui/overlays/DeathModal.ts`
- `src/data/schemas/AutomationAbilities.schema.ts`
- `public/data/automation-abilities.json`
- Test files (see below)

### Test files
- `tests/unit/systems/combat/Formulas.test.ts`
- `tests/unit/systems/combat/CombatEngine.combat.test.ts`
- `tests/unit/systems/combat/CombatEngine.cast.test.ts`
- `tests/unit/systems/combat/CombatEngine.lifecycle.test.ts`
- `tests/unit/systems/combat/AutomationSystem.test.ts`
- `tests/unit/systems/combat/CombatTelemetry.test.ts`
- `tests/pbt/CombatFormulas.pbt.test.ts` (500 runs for hit/damage/XP)
- `tests/pbt/BuffRefresh.pbt.test.ts` (100 runs)
- `tests/pbt/AutomationGuards.pbt.test.ts` (100 runs)
- `tests/perf/combat-tick.bench.ts` (NFR-U4-PERF-01)

---

## Tech Stack Decisions Summary

| Concern | Decision |
|---|---|
| Combat tick scheduler | `setInterval` 250ms in CombatEngine |
| Combat RNG | Pluggable; defaults to `Math.random` |
| Damage numbers | Phaser tweens (built-in, no library) |
| Particle effects | Phaser particle emitter |
| Combat data | New `automation-abilities.json` + Zod schema |
| Telemetry buffer | In-memory, last 100 sessions |
| Logging | Debug-level for routine combat events; warn/info for deaths + purchases |
| Pause mechanism | `pause()` / `resume()` API on CombatEngine; 10s safety timer in DeathModal |
| New deps | None |
