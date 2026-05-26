# Unit 1 — Business Rules

## Data Validation Rules

### Rule DV-01: Class Definition Validation
Each entry in `classes.json` must satisfy:
- `id` ∈ {'warrior', 'magician', 'druid'} (exact set; no other classes in v1.0)
- `baseStats` contains all 7 stat fields (STR, STA, INT, WIS, AGI, DEX, CHA)
- All `baseStats` values are integers in `[1, 100]`
- `hitPointsPerLevel ≥ 1`
- `manaPerLevel ≥ 0` (0 for non-mana users)
- `primaryStat` ∈ CharacterStat enum
- If `pureCaster === true`, then `meleeCapable === false` and `manaUser === true`
- If `manaUser === false`, then `manaPerLevel === 0`
- `startingSpells[]` references must resolve in `spells.json`
- `armorRestrictions[]` and `weaponRestrictions[]` use valid enum values

### Rule DV-02: Mob Definition Validation
Each entry in `mobs.json` must satisfy:
- `id` is unique
- `level` ∈ `[1, 60]`
- `hp ≥ 1`
- `damageRange.min ≥ 1`, `damageRange.max ≥ damageRange.min`
- `armorClass ≥ 0`
- `xpReward ≥ 1`
- `lootTableId` resolves in `loot-tables.json`
- `respawnSeconds ≥ 1`
- `runsAtPercent` ∈ `[0, 100]`
- All `assists[]` mob IDs resolve in `mobs.json` (no dangling references)
- All `procAbilities[].chance` ∈ `[0, 1]`

### Rule DV-03: Item Definition Validation
Each entry in `items.json` must satisfy:
- `id` is unique
- If `itemType === 'weapon'`: `weaponType` is set; `damage` is set with valid min/max/delayMs
- If `itemType === 'armor'`: `armorType` is set; `slot` is one of the wearable slots (not 'inventory')
- `slot` is a valid EquipmentSlot or literal 'inventory'
- `levelRequirement ≥ 1`
- `weight ≥ 0`
- `sellPrice ≥ 0`
- All `stats` entries (if present) use valid CharacterStat keys
- All `classRestrictions[]` resolve to valid CharacterClassId
- `spriteKey` exists in loaded sprite atlas

### Rule DV-04: Spell Definition Validation
Each entry in `spells.json` must satisfy:
- `id` is unique
- `levelRequired` ∈ `[1, 60]`
- `manaCost ≥ 0`
- `castTimeMs ≥ 0`
- `cooldownMs ≥ 0`
- `classRestrictions[]` is non-empty (every spell must be class-restricted)
- If `effectType === 'damage'`: `damageRange` and `damageType` must be set
- If `effectType === 'heal'`: `healRange` must be set; `targetType` should be 'self' or 'ally'
- If `effectType === 'summon'`: `petType` must be set; `targetType` must be 'self'
- If `recurringTick` is set: `intervalMs > 0` and `ticks ≥ 1`

### Rule DV-05: Loot Table Validation
Each entry in `loot-tables.json` must satisfy:
- `id` is unique
- All `guaranteedDrops[].itemId` resolve in `items.json`
- All `randomDrops[].itemId` resolve in `items.json`
- All `rareDrops[].itemId` resolve in `items.json`
- All `chance` values ∈ `[0, 1]`
- All `quantity` and `maxQuantity` values ≥ 1
- If `goldRange` is set: `min ≥ 0`, `max ≥ min`

### Rule DV-06: Zone Definition Validation
Each entry in `zones.json` must satisfy:
- `id` is unique
- `levelRange.min ≥ 1`, `levelRange.max ≥ levelRange.min`, `levelRange.max ≤ 60`
- `backgroundAssetKey` exists in loaded sprite atlas
- `musicAssetKey` exists in loaded audio cache
- All `mobPool[].mobId` resolve in `mobs.json`
- All `mobPool[].weight ≥ 1`, `maxConcurrent ≥ 1`
- All `connections[].toZoneId` resolve in `zones.json`
- No self-loop connections (zone cannot connect to itself)
- If a connection's `unlockCondition.type === 'item'`, the `requiredItemId` must resolve in `items.json`

### Rule DV-07: Cross-File Reference Integrity
All inter-file references must resolve at validation time:
- `MobDefinition.lootTableId` → `LootTable.id`
- `LootTable.*.itemId` → `ItemDefinition.id`
- `ZoneDefinition.mobPool.mobId` → `MobDefinition.id`
- `ZoneConnection.toZoneId` → `ZoneDefinition.id`
- `ClassDefinition.startingSpells` → `SpellDefinition.id`
- `MobDefinition.assists[]` → `MobDefinition.id`

---

## Validation Enforcement Mode

| Mode | Trigger | Behavior |
|---|---|---|
| Strict (dev) | `import.meta.env.DEV === true` | Any validation failure throws with detailed schema path; game refuses to start |
| Lenient (prod) | `import.meta.env.PROD === true` | Invalid entries logged at WARN level and skipped; game continues with valid subset |

This dual mode (Question 9 answer C) ensures developers catch data errors immediately while protecting players from data-quality regressions in production.

---

## Save Versioning Policy

### Rule SV-01: Version Field Required
Every save MUST include a top-level `saveVersion: number` field. Saves missing this field are treated as corrupted (rejected with CorruptionModal).

### Rule SV-02: Version Increments
The `CURRENT_SAVE_VERSION` constant increments by 1 whenever the `SerializedGameState` shape changes in a non-backward-compatible way. Examples that require an increment:
- Field renamed
- Field removed
- Field type changed
- New required field added without a default

Examples that do NOT require an increment:
- New optional field added
- Field semantics unchanged

### Rule SV-03: Migration Coverage
For every increment of `CURRENT_SAVE_VERSION`, a migration function `N→N+1` MUST be registered in `SaveMigrator`. Migration functions:
- Take a `SaveData` at version N
- Return a `SaveData` at version N+1
- Are pure: no side effects, no external service calls
- Are tested with PBT: any valid v(N) save deserializes after migration to v(N+1)

### Rule SV-04: Migration Chain
Loading a save at version `K < CURRENT_SAVE_VERSION` runs migrations sequentially: `K → K+1 → K+2 → ... → CURRENT_SAVE_VERSION`. No version skipping.

### Rule SV-05: Hybrid Failure Recovery
If any migration in the chain throws, present the `MigrationFailedModal` with two options:
1. **Reset to fresh character** — deletes the save from localStorage; player loses all progress
2. **Export broken save** — downloads the raw save JSON for manual recovery; player keeps the file but cannot load it in the current build

The user must explicitly select one; the game cannot proceed otherwise.

### Rule SV-06: Save Integrity Check (SECURITY-13)
On every save:
1. Serialize `state` to JSON
2. Compute SHA-256 hash of the serialized string
3. Store as `saveData.checksum`

On every load:
1. Read `saveData.checksum`
2. Recompute SHA-256 of `JSON.stringify(saveData.state)`
3. If mismatch: show `CorruptionModal` (Reset / Export Raw)

This protects against:
- Manual editing of localStorage (cheating prevention is light-touch — single-player game)
- localStorage data corruption
- Incomplete writes (browser crash mid-save)

---

## Error Handling Rules

### Rule EH-01: Global Error Handler (SECURITY-15)
The application MUST install:
- `window.addEventListener('error', handleError)`
- `window.addEventListener('unhandledrejection', handleRejection)`

Both handlers:
1. Log the error via `Logger.error()` with full stack trace
2. Add the entry to the Logger ring buffer for bug reports
3. Show a non-blocking toast notification: "An unexpected error occurred. The game will attempt to continue."
4. Do NOT propagate the error further (prevent default browser behavior)

### Rule EH-02: Fail-Closed on Critical Failures
When a critical subsystem fails (DataManager validation in dev, save corruption, audio context destroyed), the game MUST:
1. Halt game ticks (combat, world)
2. Show a blocking modal explaining the issue
3. Offer only safe actions: Reload, Reset, Export

The game MUST NOT continue with potentially-corrupt state.

### Rule EH-03: User-Facing Error Messages (SECURITY-09)
Error messages shown to the user MUST NOT include:
- Stack traces
- Internal file paths
- TypeScript class/property names beyond what a player would understand
- Framework version information

Generic patterns:
- "Game data could not be loaded. Please reload the page." (instead of "JSON parse error at line 42")
- "Save could not be loaded." (instead of "Migration v2→v3 threw RangeError")

Full diagnostic information is logged via `Logger.error()` and available in the ring buffer for support.

### Rule EH-04: Logger Constraints (SECURITY-03)
The `Logger` MUST:
- Never log player input verbatim if it could contain sensitive data (no sensitive data is expected in EverCrest, but the rule stands)
- Include `timestamp`, `level`, `message`, optional `context` for every entry
- Strip `debug` calls at production build time (Vite `define` config replaces with no-op)
- Maintain a ring buffer of the last 500 entries in memory
- Expose `getRecentLogs()` and `exportLogs()` for support / bug reports

---

## Audio Behavior Rules

### Rule AU-01: Cross-fade Duration Fixed
Music cross-fade is exactly 2000ms (Question 8 answer C). Not user-configurable in v1.0.

### Rule AU-02: Single Active Music Stream Outside Cross-fade
At any time outside a cross-fade window, exactly one music track is playing. During cross-fade, two tracks play simultaneously with opposing volume curves.

### Rule AU-03: Volume Floor
If `settings.audio.masterMute === true`, no audio plays (music or SFX) regardless of individual volume sliders. Setting `musicVolume === 0` mutes music but does not block SFX.

### Rule AU-04: Audio Format Constraint
v1.0 ships OGG audio only (Question 7 answer A). The `_headers` file should NOT serve audio with caching directives that would prevent updates.

### Rule AU-05: SFX Rate Limiting
To prevent SFX spam during high-frequency combat events (e.g., 10 mobs dying in the same tick), each SFX has an internal rate-limit: minimum 50ms between consecutive plays of the same SFX ID.

---

## Bootstrap Order Rules

### Rule BS-01: DataManager Initialization Order
`DataManager.validateAllData()` MUST complete before any other service is instantiated. Services depend on data being available at construction time.

### Rule BS-02: Phaser-Context Services Are Lazy
`AudioManager` and `UIManager` MUST NOT be constructed in `GameManager.initialize()`. They require Phaser scene context (`Phaser.Sound.BaseSoundManager` and the DOM canvas mount point) which only exists once `GameScene.create()` has run.

### Rule BS-03: Registry Access Pattern
Phaser scenes access services exclusively via `this.registry.get('gameManager')`. No service is exposed as a module-level global. This keeps testability intact and avoids initialization-order bugs.
