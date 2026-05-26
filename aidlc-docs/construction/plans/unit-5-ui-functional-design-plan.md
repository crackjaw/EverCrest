# Unit 5 (UI System) — Functional Design Plan

## Plan Overview

Unit 5 implements the in-game UI: UIManager, Panel base class with full EQ-style window management, and 7 panel subclasses. It also takes over the death modal from Unit 4's temporary main.ts subscriber.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `domain-entities.md` — UILayoutState, PanelLayoutState, MessageEntry types
- [x] `business-logic-model.md` — panel drag/resize flows, render lifecycle, event subscriptions per panel
- [x] `business-rules.md` — default panel layout, combat log filtering, target con color formula
- [x] `frontend-components.md` — individual panel layouts (ASCII mockups + props)

---

## Functional Design Questions

### Question 1 — Default Panel Layout
When a character first enters a zone, where do the 7 panels start positioned?

A) Classic EQ default: Character Sheet bottom-left, Inventory bottom-right, Combat Log top-right, Spell Book center-right, Buff Bar top-center, Target Window top-left, Mini-Map bottom-center
B) Modern overlay: Combat Log + Target Window + Buff Bar pinned to edges; Character Sheet, Inventory, Spell Book closed by default (player opens via toolbar buttons)
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 2 — Combat Log Capacity
How many messages does the Combat Log retain in memory?

A) 200 messages — last ~5 minutes of moderate combat; minimal memory
B) 500 messages — long session coverage; matches Logger ring buffer pattern
C) 1000 messages — heavy session coverage; ~200KB memory
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 3 — Combat Log Message Categories
Which message categories should the Combat Log distinguish (color-coded)?

A) Minimal (4): hits, misses, spells, system (zone, level-up, item)
B) Standard (6): hits-to-mob, hits-from-mob, misses, spells, loot, system
C) Full (9): hits-to-mob, hits-from-mob, miss-by-you, miss-by-mob, spell-cast, spell-hit, loot, xp, system
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 4 — Combat Log Filtering
Should the player be able to filter what shows in the combat log?

A) Yes — checkbox per category; settings persist in UILayoutState
B) No — fixed display; v1.0 ships with all messages visible
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Inventory Panel Layout
The InventoryState has 8 top-level containers + per-container bag sub-slots. How is this rendered?

A) Two-section view: top section shows 8 container slots in a 4×2 grid; bottom section shows the contents of whichever bag is selected (click a container slot to expand its contents below)
B) Flat unified grid: all slots (top-level + bag sub-slots) rendered as one continuous grid; bag contents adjacent to their parent slot
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — Equipment Slots on Character Sheet
The Character Sheet shows 21 equipment slots (Full EQ). How are they arranged?

A) Body silhouette: slots positioned around a character figure (head at top, feet at bottom, hands at sides) — matches EQ paper-doll
B) Grid list: 3-column grid of slots labeled "Head", "Neck", etc. — easier on small viewports
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Buff Bar Display
Active buffs are shown in a row. How is each buff rendered?

A) Icon-only with hover tooltip showing details (name, stat bonuses, time remaining)
B) Icon + tiny text showing remaining time (e.g., "12:34"); hover for full details
C) Icon + name + time always visible (wider but more informative)
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 8 — Target Window Con Color Formula
Target Window shows mob con color (green/blue/white/yellow/red). What determines color?

A) Level difference: ≤−6 green, −5 to −2 light blue, −1 to +1 white, +2 to +4 yellow, ≥+5 red (EQ-style)
B) HP percentage: full green; bleed to red as HP drops
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Mini-Map Content
The MiniMap renders the current zone. What does it show?

A) Player position only (single dot on a textured background)
B) Player + nearby mob positions (uses MobInstance.position field from Unit 3)
C) Player + mobs + corpses + zone exits
D) Other (please describe after [Answer]: tag below)

[Answer]: D - Player + mobs + zone exits

---

### Question 10 — Spell Book Panel Sections
The Spell Book shows known spells + memorized slots. Layout?

A) Two sections: top = 9 memorized slot bar (drag-to-reorder); bottom = scrollable list of all known spells (drag from list into slot)
B) Three sections: top = memorized bar; middle = known spells by school/level; bottom = spell preview (selected spell's full description + damage/mana)
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 11 — Death Modal Ownership (Replaces Unit 4 Temporary)
Unit 4 has a temporary SHOW_DEATH_MODAL subscriber in main.ts. Unit 5 takes it over. How?

A) UIManager subscribes to SHOW_DEATH_MODAL and renders a styled death modal (DOM); player clicks "Respawn" button to dismiss; 10s safety timer still applies
B) New DeathModalPanel (extends Panel) — but unlike normal panels, it's modal (blocks UI) and not draggable
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 12 — Panel Drag Boundaries
When the player drags a panel, what are the constraints?

A) Clamp to viewport: panel position is clamped so the title bar is always at least partially visible
B) Allow off-screen: player can drag panels fully off-screen; a "Reset Layout" button restores defaults
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 13 — Action Bar (currently in CombatScene)
Unit 4 created a placeholder "IN COMBAT" indicator in CombatScene. Unit 5 builds the real action bar. Where does it live?

A) Phaser GameObject in CombatScene (canvas-rendered; Unit 5 just enhances the existing CombatScene)
B) DOM panel managed by UIManager (HTML/CSS like other panels; CombatScene's "IN COMBAT" indicator is removed)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 14 — Panel Resize Constraints
Should panels have min/max dimensions?

A) Each panel declares its own min size; no max (can grow to full viewport)
B) Global min (200×120) + per-panel max
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 15 — Settings Panel Mid-Game
Unit 1 has a SettingsOverlay accessible from MainMenu. Should the same overlay be reachable mid-game?

A) Yes — add a "Settings" button to a top-of-screen toolbar (or hotkey: Escape opens settings menu mid-game)
B) No — settings only available from MainMenu (player must return to MainMenu to adjust)
C) Other (please describe after [Answer]: tag below)

[Answer]: A
