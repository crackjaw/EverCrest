# Unit 5 (UI System) — NFR Design Plan

## Plan Overview

This plan resolves Unit 5-specific design patterns before code generation.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-design-patterns.md` — base class architecture, drag state, render coalescing, drag-and-drop
- [x] `logical-components.md` — UIManager outline, Panel base, all 7 subclasses, Toolbar, DeathModal

---

## NFR Design Questions

### Question 1 — Panel Base Class Structure
How should the Panel base class expose its lifecycle to subclasses?

A) Template method: base class implements `mount()`, calls protected `buildBody()` and `setupSubscriptions()` hooks that subclasses override
B) Composition: subclasses receive a "PanelHost" object from the base and call methods on it (no inheritance hierarchy)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Drag State Management
Multiple panels are draggable. Where lives the drag state machine?

A) Per-panel: each Panel instance owns its own `isDragging`, `dragOffsetX/Y`; mouse handlers on document level disambiguate via active panel reference
B) Centralized: UIManager owns a single drag controller; panels register their title bars; one global pointermove listener
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 3 — Combat Log Auto-Scroll Detection
The Combat Log auto-scrolls to bottom on new messages — unless the player has scrolled up to read history. How is this detected?

A) On scroll event, check `scrollTop + clientHeight === scrollHeight` (within 4px tolerance); if not at bottom, disable auto-scroll
B) Simpler: track a `userScrolledUp` boolean; set true on any scroll event; reset false on scroll-to-bottom button (added to filter row)
C) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 4 — Inventory Drag-and-Drop
Player drags item from one inventory slot to another (or to an equipment slot). HTML5 Drag-and-Drop API or custom?

A) HTML5 Drag-and-Drop API (`draggable="true"`, `ondragstart`, `ondrop`) — native browser support; styling can be limited
B) Custom pointer-based drag using the same Pointer Events as panel drag — more code but consistent UX with panel dragging
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Spell Book Memorization UX
Spell book has a 9-slot memorized bar + a list of known spells. How does the player put a spell in a slot?

A) Click spell in list → click memorized slot to assign (two-click flow; explicit; no drag)
B) Drag spell from list to slot (matches inventory)
C) Both: drag-and-drop OR click-click (whichever is easier)
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 6 — Panel Z-Order on Focus
When the player clicks a panel, should it come to the front?

A) Yes — clicking any part of a panel raises its z-index above other panels (matches EQ window behavior)
B) No — panels have fixed z-order based on type (combat log always on top; character sheet always behind, etc.)
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 7 — Tooltips for Buff Bar + Inventory
Hover tooltips show item/buff details. How are they rendered?

A) On-demand `<div>` appended to body on mouseenter; positioned via `getBoundingClientRect`; removed on mouseleave; one global tooltip instance
B) Per-element absolute `<div>` rendered inside each panel; show/hide on hover
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Subscription Lifecycle in Panels
Each panel subscribes to EventBus events. When the panel is hidden/closed (not destroyed), should subscriptions stay active?

A) Stay subscribed — render still runs in the background; just no visible change. Cheap, simple
B) Unsubscribe on hide; re-subscribe on show — saves render cycles but adds complexity
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Action Bar Hotkey Conflicts
Action bar uses keys 1-9 to cast spells. What if the player is typing in a text field (name input, future chat)?

A) Hotkeys only trigger when `document.activeElement` is not an input/textarea
B) Hotkeys always trigger; player must use ESC to defocus before typing
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 10 — Error in Panel Render
A panel's `render()` throws. What happens?

A) Catch in base class; log error; show placeholder "Panel error — see debug log" message in the panel body; don't crash UI
B) Let it propagate to global error handler; full game halt via GameErrorOverlay
C) Other (please describe after [Answer]: tag below)

[Answer]: A
