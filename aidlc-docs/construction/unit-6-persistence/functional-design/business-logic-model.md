# Unit 6 — Business Logic Model

## Save Slot Selection Flow (Q1 = B: 3 Slots)

```
MainMenuScene:
  - "Play EverCrest" button → opens SaveSlotPicker (new DOM modal)
  - SaveSlotPicker reads `evercrest_slot_metadata` (one localStorage call)
  - For each slot 0..2:
    - If empty: render "Empty Slot {n}" + [Play] button
    - If occupied: render "{name} — Level {N} — {classId}" + [Continue], [Export], [Delete Save] buttons
  - On [Play] (empty slot): set activeSaveSlot, open CharacterCreator, on create call PersistenceSystem.save()
  - On [Continue] (occupied slot): set activeSaveSlot, PersistenceSystem.load(), then startUI/startWorld
  - On [Delete Save] (Q12 = B): confirmation modal → PersistenceSystem.deleteSave(slot)
```

---

## Auto-Save Flow (2s Debounce + Q3 beforeunload)

```
class PersistenceSystem extends ServiceBase:
  private saveDebounceTimer: number | null = null
  private lastSavedAt = 0
  private pendingSave = false

  constructor:
    subscribe(SAVE_REQUESTED, () => this.requestSave())
    setInterval(() => this.requestSave(), 30_000)  // 30s periodic backup save
    window.addEventListener('beforeunload', () => this.flushSync())   // Q3 = A

  requestSave(): void:
    if not gameManager.gameState.activeSaveSlot: return
    this.pendingSave = true
    if this.saveDebounceTimer !== null: clearTimeout(this.saveDebounceTimer)
    this.saveDebounceTimer = setTimeout(() => this.executeSave(), 2000)

  executeSave(): void:
    this.saveDebounceTimer = null
    this.pendingSave = false
    try:
      const slot = gameManager.gameState.activeSaveSlot
      const data = this.buildSaveData()
      this.writeSlot(slot, data)
      this.lastSavedAt = Date.now()
      eventBus.emit(SAVE_COMPLETED, { timestamp: new Date().toISOString() })
    catch err:
      if isQuotaError(err): this.handleQuotaExceeded(slot, data)
      else: this.handleSaveError(err)

  flushSync(): void:
    if not this.pendingSave: return
    if this.saveDebounceTimer: clearTimeout(this.saveDebounceTimer)
    this.executeSave()  // Q3 = A: sync flush on beforeunload
```

---

## buildSaveData

Aggregates state from all systems into a SaveData envelope:

```
buildSaveData(): SaveData:
  const character = gameManager.characterSystem.getCharacter()
  const inventory = gameManager.characterSystem.getInventory()
  const stateSnapshot: SerializedGameState = {
    character,
    inventory,
    world: gameManager.worldSystem.serializeWorld(),
    combat: {},  // SerializedCombatState is intentionally empty per Unit 4 design
    automation: this.serializeAutomation(),
    prestige: {},  // Unit 7 placeholder
    uiLayout: gameManager.gameState.uiLayout,
  }
  const serialized = JSON.stringify(stateSnapshot)
  const checksum = await ChecksumUtil.computeSHA256(serialized)
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    characterName: character.name,
    characterClass: character.classId,
    checksum,
    state: stateSnapshot,
  }
```

---

## writeSlot

```
writeSlot(slot: SaveSlotIndex, data: SaveData): void:
  const json = JSON.stringify(data)
  localStorage.setItem(saveSlotKey(slot), json)
  this.updateSlotMetadata(slot, data)

updateSlotMetadata(slot, data):
  const index = this.readSlotMetadata()
  index.slots[String(slot)] = {
    slot,
    characterName: data.characterName,
    characterClass: data.characterClass,
    level: data.state.character.level,
    savedAt: data.updatedAt,
  }
  localStorage.setItem(SLOT_METADATA_KEY, JSON.stringify(index))
```

---

## Load Flow

```
load(slot: SaveSlotIndex): Result<SaveData>:
  const raw = localStorage.getItem(saveSlotKey(slot))
  if not raw: return fail('item_not_found')

  let parsed: SaveData
  try:
    parsed = JSON.parse(raw)
  catch:
    showSaveCorruptionModal('json_parse_error')
    return fail('item_not_found')

  // Schema validation (Q5 = A: schema-only)
  const validationResult = SaveDataSchema.safeParse(parsed)
  if not validationResult.success:
    Logger.error('Save schema invalid', { issues: validationResult.error.issues })
    eventBus.emit(LOAD_FAILED, { reason: 'corrupt' })
    showSaveCorruptionModal('integrity_check_failed')
    return fail('item_not_found')

  // Integrity check (SECURITY-13 from Unit 1)
  const expectedChecksum = parsed.checksum
  const recomputed = await ChecksumUtil.computeSHA256(JSON.stringify(parsed.state))
  if recomputed !== expectedChecksum:
    Logger.warn('Save checksum mismatch', { slot, expected: expectedChecksum, got: recomputed })
    eventBus.emit(LOAD_FAILED, { reason: 'corrupt' })
    showSaveCorruptionModal('integrity_check_failed')
    return fail('item_not_found')

  // Future version check
  if parsed.saveVersion > CURRENT_SAVE_VERSION:
    showSaveCorruptionModal('future_version')
    return fail('item_not_found')

  // Migration chain (Q6 = B: skip-failing)
  if parsed.saveVersion < CURRENT_SAVE_VERSION:
    const { result, skipped } = SaveMigrator.migrate(parsed)
    parsed = result
    if skipped.length > 0:
      Logger.warn('Some migrations were skipped', { skipped })

  // Apply to systems
  gameManager.characterSystem.loadCharacter(parsed.state.character, parsed.state.inventory)
  gameManager.worldSystem.applyLoaded(parsed.state.world)
  this.applyAutomation(parsed.state.automation)
  gameManager.gameState.uiLayout = parsed.state.uiLayout
  gameManager.gameState.activeSaveSlot = slot

  this.lastSavedAt = Date.parse(parsed.updatedAt)
  return ok(parsed)
```

---

## Migration Chain (Q6 = B)

```
SaveMigrator.migrate(input):
  let current = input
  const skipped: number[] = []

  while current.saveVersion < CURRENT_SAVE_VERSION:
    const migration = this.migrations.get(current.saveVersion)
    if not migration:
      throw new Error(`No migration registered for v${current.saveVersion} → v${current.saveVersion + 1}`)

    try:
      const next = migration(current)
      if next.saveVersion === current.saveVersion:
        throw new Error('Migration did not advance version')
      current = next
    catch err:
      Logger.error('Migration failed; skipping', {
        fromVersion: current.saveVersion,
        error: String(err),
      })
      skipped.push(current.saveVersion)
      // Force-advance the version stamp; data may be inconsistent — caller logs warning
      current = { ...current, saveVersion: current.saveVersion + 1 }

  return { result: current, skipped }
```

**Edge case**: if ALL migrations fail, the version stamp still advances and the save still loads (Q6 = B "skip failing and continue"). This is intentionally permissive — preserves the player's progress when the cost of corruption is low and the cost of a hard reset is high.

---

## Export Flow (Q4 = B Pretty JSON, Q8 = A Descriptive Filename)

```
exportSave(slot: SaveSlotIndex): void:
  const raw = localStorage.getItem(saveSlotKey(slot))
  if not raw:
    Logger.warn('Cannot export — slot empty', { slot })
    return
  const parsed: SaveData = JSON.parse(raw)
  const pretty = JSON.stringify(parsed, null, 2)
  const blob = new Blob([pretty], { type: 'application/json' })
  const url = URL.createObjectURL(blob)

  const filename = `evercrest_save_${slugify(parsed.characterName)}_${parsed.updatedAt.replace(/[:.]/g, '-')}.json`
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
```

---

## Import Flow (Q5 = A: Schema-Only)

```
importSave(file: File, targetSlot: SaveSlotIndex): Promise<Result>:
  const text = await file.text()
  let parsed: unknown
  try:
    parsed = JSON.parse(text)
  catch:
    return fail('invalid_target')

  const validation = SaveDataSchema.safeParse(parsed)
  if not validation.success: return fail('invalid_target')

  // Write to target slot
  localStorage.setItem(saveSlotKey(targetSlot), text)
  this.updateSlotMetadata(targetSlot, validation.data)
  return okVoid()
```

No checksum recomputation on import — the player chose to import this file knowingly. SHA-256 is still validated on the next *load* via the standard integrity check.

---

## Delete Flow (Q12 = B: MainMenu Button)

```
deleteSave(slot: SaveSlotIndex): void:
  localStorage.removeItem(saveSlotKey(slot))
  const index = this.readSlotMetadata()
  delete index.slots[String(slot)]
  localStorage.setItem(SLOT_METADATA_KEY, JSON.stringify(index))
  if gameManager.gameState.activeSaveSlot === slot:
    gameManager.gameState.activeSaveSlot = null
  Logger.info('Save deleted', { slot })
  eventBus.emit(SAVE_DELETED, { slot })
```

Confirmation modal is shown by MainMenuScene before calling `deleteSave`.

---

## Quota Handling (Q9 = B: Trim)

```
handleQuotaExceeded(slot, data):
  Logger.warn('localStorage quota exceeded; trimming and retrying', { slot })
  const trimmed = this.trim(data)
  Logger.info('Trim complete', { trimmedFields: trimmed.fieldsTrimmed, bytesFreed: trimmed.trimmedBytes })
  try:
    this.writeSlot(slot, data)
  catch err2:
    Logger.error('Save failed even after trim', { error: String(err2) })
    eventBus.emit(SAVE_FAILED, { reason: 'quota_exceeded' })
    this.pause()   // pause auto-save to avoid log flood

trim(data):
  // v1.0 saves are tiny; this is defensive scaffolding
  // No actual fields to trim in current schema — return zero-trim result
  return { trimmedBytes: 0, fieldsTrimmed: [] }
```

---

## Save Timestamp (Q2 = B Toolbar + Q7 = A Settings)

The Toolbar shows a brief "Saved Xs ago" / "Saved Xm ago" string updated every 30 seconds:

```
Toolbar.updateSaveTimestamp():
  const info = persistenceSystem.getLastSavedInfo()
  if info.lastSavedAt === 0: this.timestampEl.textContent = 'Not yet saved'
  else:
    const ageMs = Date.now() - info.lastSavedAt
    this.timestampEl.textContent = `Saved ${formatAge(ageMs)} ago`
```

The Settings overlay shows the full ISO timestamp on the "Save" section.

---

## SAVE_COMPLETED → Toolbar Refresh

The Toolbar subscribes to `SAVE_COMPLETED` to refresh the indicator immediately after a save (without waiting for the 30s poll). Implemented in `Toolbar.mount()`.
