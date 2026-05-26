# Unit 5 (UI System) — NFR Requirements Plan

## Plan Overview

Most NFRs inherit from Units 1-4. The questions below resolve UI-specific concerns.

Please fill in each `[Answer]:` tag and let me know when done.

---

## Artifacts to Produce

- [x] `nfr-requirements.md` — UI performance, render strategy, testing
- [x] `tech-stack-decisions.md` — DOM rendering strategy, additional CSS

---

## NFR Questions

### Question 1 — Drag/Resize Frame Rate Target
While dragging or resizing a panel, what's the frame rate target?

A) 60 FPS — drag motion must be perfectly smooth
B) 30 FPS minimum — small stutters acceptable on lower-end hardware
C) No explicit target — let the browser do its thing
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 2 — Panel Render Strategy
When a panel re-renders, how is the DOM updated?

A) Full innerHTML wipe + rebuild (simplest; per Rule UI-12; "wipe and rebuild" pattern)
B) Reconciler: compare old vs new tree, update only changed nodes (faster but more code)
C) Virtual list for combat log (1000 messages) only; everything else full wipe
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 3 — Combat Log Virtualization
The Combat Log can hold 1000 messages. Render all in DOM?

A) Yes — render all 1000 as flat `<div>` elements; browser handles overflow scrolling (acceptable: ~1000 divs is fine)
B) Virtual scroll: render only visible messages (~30); update on scroll
C) Truncate visible to last 200; keep 1000 in memory but only show last 200
D) Other (please describe after [Answer]: tag below)

[Answer]: C

---

### Question 4 — Save Trigger from UI
Panel position/size changes happen frequently (every drag pixel). Save on every change?

A) Only on drag-end + resize-end + visibility-toggle (matches behavior in business-logic-model.md)
B) All of A + filter checkbox toggles
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 5 — Touch Input Support
Should panels support touch dragging (tablets, touchscreen laptops)?

A) Yes — handle touchstart/touchmove/touchend alongside mousedown/mousemove/mouseup
B) No — desktop mouse only in v1.0; touch is post-v1.0
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 6 — UI Testing Strategy
How do we test panels?

A) jsdom + Vitest: instantiate UIManager + panels; assert DOM structure + simulate clicks via Testing Library
B) Same as A + add Playwright e2e tests for full drag/resize/panel interaction flows (browser-real testing)
C) Skip integration tests for UI in v1.0; rely on manual smoke testing + unit tests of helpers
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

### Question 7 — Logging Verbosity for UI Events
Panels emit/receive many events. What logging level?

A) Debug-only for routine renders/drags/resizes; info for visibility toggles + reset layout
B) Silent — no logging for routine UI events; rely on Logger ring buffer being populated by domain events
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 8 — Reset Layout Behavior
When "Reset Layout" is invoked (e.g., from Settings), what happens?

A) Reset all panel positions/sizes to defaults; restore default visibility (per UI-01); preserve combat log filter state
B) Reset everything including filters
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 9 — Concurrent Rendering of Panels
Multiple panels can fire renders on the same tick (e.g., LEVEL_UP triggers CharacterSheet + CombatLog + BuffBar). How is this handled?

A) Synchronous: each panel renders synchronously in subscription order; total render time bounded by sum of individual renders
B) Batched via `requestAnimationFrame`: schedule renders for next frame; multiple dirty panels coalesce
C) Other (please describe after [Answer]: tag below)

[Answer]: A

---

### Question 10 — Accessibility Audit Target
Unit 1 set WCAG 2.1 AA as the baseline. For Unit 5 specifically:

A) WCAG 2.1 AA — text contrast, keyboard navigation, focus rings, ARIA labels on interactive elements
B) Add WCAG 2.1 AAA for combat log readability (7:1 contrast)
C) WCAG 2.1 AA + screen reader testing pass (VoiceOver/NVDA)
D) Other (please describe after [Answer]: tag below)

[Answer]: A
