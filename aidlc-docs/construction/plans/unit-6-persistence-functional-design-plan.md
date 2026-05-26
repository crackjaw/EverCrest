# Unit 6 (Persistence System) — Functional Design Plan

## Plan Overview

Unit 6 implements the save/load flow that Units 1-5 have been emitting `SAVE_REQUESTED` events into. This includes auto-save with 2s debounce, migration support, integrity checks, and export/import.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `domain-entities.md` — Migration registry types, SerializedGameState aggregation
- [x] `business-logic-model.md` — Auto-save flow, load flow, migration chain, export/import
- [x] `business-rules.md` — Save versioning rules, integrity check, migration safety

---

## Functional Design Questions

### Question 1 — Save Slots
Should v1.0 support multiple save slots, or a single save?

A) Single save: one `evercrest_save` localStorage key; player has one character at a time
B) Multiple slots: 3 character slots; MainMenu shows slot picker; each character has its own save
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Auto-Save Indicator UI
Should the player see a visual indicator when an auto-save happens?

A) Yes — small "Saving..." flash in the top-right corner (1-2 seconds, fades)
B) Yes — persistent "Saved 2 minutes ago" timestamp in the toolbar
C) No — silent saves; player learns of issues only on load failure
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 3 — Save-on-Quit Behavior
Browsers fire `beforeunload` when the user closes the tab. Should we force a final save?

A) Yes — synchronous save on `beforeunload`; localStorage.setItem is sync so this works
B) No — rely on the 2s debounce; player accepts potential data loss when closing immediately after an action
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 4 — Export Format
What format does "Export Save" produce?

A) Raw JSON — human-readable, easily edited by users (open-source-friendly)
B) Pretty-printed JSON — same content as A but with indentation for readability
C) Base64-encoded JSON — opaque to users, slight obfuscation against casual edits
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 5 — Import Validation Strictness
When the player imports a save file, how strict is validation?

A) Schema-only: validate JSON structure + types; reject if any field is wrong
B) Schema + checksum: validate JSON + recompute SHA-256 and check against stored checksum; reject if mismatched
C) Schema + checksum + sanity: also verify level ∈ [1,60], stats in valid ranges, etc. (defense against malicious files)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — Migration Chain Failure Recovery
If a migration in the chain (v1 → v2 → v3) throws, what happens?

A) Show SaveCorruptionModal with "Reset" + "Export Broken" buttons (per business-rules.md SV-05 from Unit 1)
B) Try each migration in isolation; skip failing ones and continue; log all failures
C) Roll back: discard the partially-migrated state; show modal with original save preserved
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 7 — Save Timestamp Display
Where is the "last saved" timestamp shown to the player?

A) Inside the Settings overlay (low-prominence; only when player goes looking)
B) Above the Toolbar (always visible at top of screen)
C) Inside the Debug Panel (developer-focused; debug-only)
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Save File Naming on Export
What's the downloaded export file named?

A) `evercrest_save_{characterName}_{ISO timestamp}.json` (descriptive; unique per export)
B) `evercrest_save.json` (simple; replaces previous export if same name)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Storage Quota Handling
localStorage has a ~5-10MB quota per origin. If a save grows large, what's the response?

A) Detect quota errors on save; show modal "Save data too large — export to file" and pause auto-save
B) Trim historical data (telemetry, combat log archive) before erroring out
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 10 — Cloud Sync
Is cloud sync in scope for v1.0?

A) No — purely localStorage in v1.0; cloud sync deferred
B) Optional — opt-in cloud sync via Itch.io's saved-data feature or future custom backend
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 11 — Migration Test Strategy
How do we guarantee migrations work as the schema evolves?

A) For each migration N → N+1, include a sample v(N) save file in `tests/fixtures/saves/` and a test that migrates it and validates the result
B) Property-based: generate arbitrary valid v(N) saves and assert v(N+1) is also valid
C) Both
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 12 — Delete Save UX
The player should be able to delete their character (start over). Where does this live?

A) Settings overlay → "Delete Character" button with confirmation modal
B) MainMenu → secondary "Delete Save" button (only visible when save exists)
C) Both
D) Other (please describe after [Answer]: tag below)

[Answer]: B
