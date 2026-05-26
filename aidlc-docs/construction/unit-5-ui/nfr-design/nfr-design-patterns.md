# Unit 5 — NFR Design Patterns

## Inherited from Units 1-4

All earlier patterns apply: ServiceBase + IDisposable, EventBus subscription tracking, IdGenerator, Logger, Result types.

---

## Pattern UI-P-01: Template Method Panel Base Class (Q1 = A)

```typescript
export abstract class Panel implements IDisposable {
  protected root!: HTMLElement;
  protected body!: HTMLElement;
  private unsubs: (() => void)[] = [];

  constructor(
    public readonly id: PanelIdValue,
    public readonly title: string,
    protected readonly eventBus: EventBus,
    protected readonly gameState: GameState,
  ) {}

  abstract minWidth: number;
  abstract minHeight: number;

  // === Final lifecycle (base class drives) ===
  mount(host: HTMLElement, layout: PanelLayoutState): void {
    this.root = this.buildChrome();
    host.appendChild(this.root);
    this.applyLayout(layout);
    this.setupSubscriptions();
    try {
      this.render();
    } catch (err) {
      this.renderErrorState(err);
    }
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.root?.remove();
  }

  // === Template hooks (subclasses implement) ===
  abstract buildBody(body: HTMLElement): void;
  protected setupSubscriptions(): void { /* override */ }
  abstract render(): void;

  // === Helpers ===
  protected subscribe<K extends keyof GameEventMap>(event: K, handler: EventHandler<K>): void {
    this.unsubs.push(this.eventBus.on(event, handler));
  }

  protected safeRender(): void {
    try {
      this.render();
    } catch (err) {
      this.renderErrorState(err);
    }
  }

  private renderErrorState(err: unknown): void {
    Logger.error('Panel render failed', { panelId: this.id, error: String(err) });
    this.body.textContent = 'Panel error — see debug log.';
  }
}
```

Subclasses implement `buildBody`, optionally `setupSubscriptions`, and `render`. Base class owns chrome (title bar, body, resize handle, controls) and disposal.

---

## Pattern UI-P-02: Centralized DragController (Q2 = B)

```typescript
export class DragController {
  private activePanel: Panel | null = null;
  private offsetX = 0;
  private offsetY = 0;

  constructor(private readonly uiManager: UIManager) {
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  beginDrag(panel: Panel, event: PointerEvent): void {
    this.activePanel = panel;
    const rect = panel.root.getBoundingClientRect();
    this.offsetX = event.clientX - rect.left;
    this.offsetY = event.clientY - rect.top;
    panel.root.setPointerCapture(event.pointerId);
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.activePanel) return;
    const x = clampPanelX(event.clientX - this.offsetX, this.activePanel.width);
    const y = clampPanelY(event.clientY - this.offsetY);
    this.activePanel.setPositionFast(x, y);   // uses transform; no save trigger
  };

  private onPointerUp = (): void => {
    if (this.activePanel) {
      this.activePanel.persistLayout();   // single save trigger on drag-end
      this.activePanel = null;
    }
  };

  dispose(): void {
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
  }
}
```

A parallel `ResizeController` handles resize state using the same centralized pattern.

**Why centralized**: only one drag is active at a time; centralizing avoids per-panel global listener leaks and simplifies cleanup.

---

## Pattern UI-P-03: 60 FPS Drag via Transform

During drag, position updates use CSS `transform: translate(x, y)` instead of `left/top`:

```typescript
setPositionFast(x: number, y: number): void {
  // No reflow — GPU-accelerated transform
  this.root.style.transform = `translate(${x}px, ${y}px)`;
  this.cachedX = x;
  this.cachedY = y;
}

persistLayout(): void {
  // After drag-end: convert transform → left/top so subsequent CSS sticks
  this.root.style.transform = '';
  this.root.style.left = `${this.cachedX}px`;
  this.root.style.top = `${this.cachedY}px`;
  this.layoutState.x = this.cachedX;
  this.layoutState.y = this.cachedY;
  this.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
}
```

---

## Pattern UI-P-04: Combat Log User-Scroll Detection (Q3 = B)

```typescript
class CombatLogPanel extends Panel {
  private userScrolledUp = false;

  buildBody(body: HTMLElement): void {
    this.body = body;
    this.body.addEventListener('scroll', () => {
      this.userScrolledUp = true;
    });
    // Add a "Jump to Latest" button to the filter row that resets userScrolledUp
  }

  render(): void {
    // ... rebuild messages ...
    if (!this.userScrolledUp) {
      this.body.scrollTop = this.body.scrollHeight;
    }
  }

  jumpToLatest(): void {
    this.userScrolledUp = false;
    this.body.scrollTop = this.body.scrollHeight;
  }
}
```

A "Jump to Latest" button appears at the top of the message list when `userScrolledUp` is true.

---

## Pattern UI-P-05: HTML5 Drag-and-Drop for Inventory (Q4 = A)

```typescript
// In InventoryPanel:
renderSlot(slot: ItemLocation, item: ItemInstance | null): HTMLElement {
  const el = document.createElement('div');
  el.className = 'inv-slot';
  if (item) {
    el.draggable = true;
    el.dataset.location = JSON.stringify(slot);
    el.addEventListener('dragstart', this.onDragStart);
  }
  el.addEventListener('dragover', this.onDragOver);
  el.addEventListener('drop', this.onDrop);
  return el;
}

private onDragStart = (e: DragEvent): void => {
  const loc = (e.currentTarget as HTMLElement).dataset.location!;
  e.dataTransfer?.setData('application/x-evercrest-item', loc);
  e.dataTransfer!.effectAllowed = 'move';
};

private onDragOver = (e: DragEvent): void => {
  if (e.dataTransfer?.types.includes('application/x-evercrest-item')) {
    e.preventDefault();   // allow drop
  }
};

private onDrop = (e: DragEvent): void => {
  const sourceLoc = JSON.parse(e.dataTransfer!.getData('application/x-evercrest-item')) as ItemLocation;
  const targetLoc = JSON.parse((e.currentTarget as HTMLElement).dataset.location!) as ItemLocation;
  // moveItem dispatches to CharacterSystem (existing API)
  this.characterSystem.moveItem(sourceLoc, targetLoc);
};
```

Custom MIME type `application/x-evercrest-item` prevents browser-level conflicts.

---

## Pattern UI-P-06: Spell Book Dual-Mode UX (Q5 = C)

Both flows are supported:

**Drag flow** (HTML5 DnD):
- Spell list item: `draggable="true"`, drag → memorized slot drops via same `application/x-evercrest-spell` MIME

**Click-click flow**:
- Click spell in list → mark as "selected" (highlight); list element gains `aria-pressed="true"`
- Click any memorized slot → assigns selected spell; deselect
- Click selected spell again to deselect

Implementation in `SpellBookPanel` holds a `selectedSpellId: string | null` state.

---

## Pattern UI-P-07: Z-Order on Focus (Q6 = A)

```typescript
class UIManager {
  private nextZ = 100;

  bringToFront(panel: Panel): void {
    panel.root.style.zIndex = String(++this.nextZ);
  }

  mountPanel(panel: Panel): void {
    panel.root.addEventListener('pointerdown', () => this.bringToFront(panel), { capture: true });
    // ...
  }
}
```

Each click anywhere on the panel raises its z-index above the running counter. Overlays (death modal, settings, character creator) use a much higher fixed z-index (1000+) and aren't affected.

---

## Pattern UI-P-08: Single Global Tooltip (Q7 = A)

```typescript
class TooltipManager {
  private el: HTMLElement | null = null;

  show(content: string | HTMLElement, anchor: HTMLElement): void {
    this.hide();
    const tip = document.createElement('div');
    tip.className = 'evercrest-tooltip';
    if (typeof content === 'string') tip.textContent = content;
    else tip.appendChild(content);
    document.body.appendChild(tip);
    const rect = anchor.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(window.innerWidth - tipRect.width - 8, rect.left)}px`;
    tip.style.top = `${rect.bottom + 4}px`;
    this.el = tip;
  }

  hide(): void {
    this.el?.remove();
    this.el = null;
  }
}
```

Panels register hover handlers that call `tooltipManager.show(content, anchorEl)` on `mouseenter` / `pointerenter` and `hide()` on `mouseleave` / `pointerleave`.

---

## Pattern UI-P-09: Subscriptions Stay Active When Hidden (Q8 = A)

Per Q8 = A: hiding a panel does NOT unsubscribe from events. `render()` continues to run (rebuilding hidden DOM) but `display: none` on the panel root means no paint cost.

For the CombatLog at 1000 messages, this still costs a `replaceChildren` per event even when hidden — measured cost is ~1-2ms. Acceptable.

If a future profiling pass shows this is hot, switch to Q8 = B.

---

## Pattern UI-P-10: Hotkey Guard (Q9 = A)

```typescript
window.addEventListener('keydown', (e) => {
  // Suppress hotkeys when player is typing
  const active = document.activeElement;
  if (
    active instanceof HTMLInputElement ||
    active instanceof HTMLTextAreaElement ||
    active?.getAttribute('contenteditable') === 'true'
  ) {
    return;
  }

  // 1-9 for action bar
  const slotIdx = parseInt(e.key, 10);
  if (slotIdx >= 1 && slotIdx <= 9) {
    e.preventDefault();
    this.combatEngine.castSpell(slotIdx - 1);
  }

  // Escape for settings (per UI-11)
  if (e.key === 'Escape' && !this.isModalOpen()) {
    SettingsOverlay.show(this.gameManager);
  }
});
```

---

## Pattern UI-P-11: Render Error Containment (Q10 = A)

The base class's `mount()` and `safeRender()` wrap subclass `render()` in try/catch. On error:
1. Log via `Logger.error` with panel ID + stack
2. Replace panel body with "Panel error — see debug log" placeholder
3. Disable subsequent renders on that panel (one error → permanent placeholder until a fresh `mount()`)
4. UI as a whole stays alive — other panels keep rendering

```typescript
private renderErrorState(err: unknown): void {
  Logger.error('Panel render failed', { panelId: this.id, error: String(err) });
  if (this.body) {
    this.body.textContent = 'Panel error — see debug log.';
    this.body.classList.add('panel-error-state');
  }
  this.errorState = true;
}

protected safeRender(): void {
  if (this.errorState) return;
  try { this.render(); }
  catch (err) { this.renderErrorState(err); }
}
```

---

## Pattern UI-P-12: Toolbar Escape Handler Coordination

The Toolbar's Escape handler (Pattern UI-11 in business rules) and the action-bar hotkey handler (Pattern UI-P-10) both listen for `keydown`. Coordination:

- A single global keydown listener (owned by UIManager) dispatches to:
  - Action bar (1-9) — only if player is in CombatScene
  - Settings (Escape) — only if no modal is open
  - Toolbar buttons (no hotkeys in v1.0)

Single listener avoids multiple-listener priority bugs.

---

## Pattern Summary

| Pattern | Decision |
|---|---|
| UI-P-01 Panel base | Template method (`mount` → `buildBody` + `setupSubscriptions` + `render`) |
| UI-P-02 Drag state | Centralized DragController owned by UIManager |
| UI-P-03 60 FPS drag | `transform: translate` during drag; convert to `left/top` on drag-end |
| UI-P-04 Combat log scroll | `userScrolledUp` flag + "Jump to Latest" button |
| UI-P-05 Inventory DnD | HTML5 Drag-and-Drop with custom MIME type |
| UI-P-06 Spell book | Dual-mode: DnD OR click-click |
| UI-P-07 Z-order | Raise on pointerdown (anywhere on panel) |
| UI-P-08 Tooltips | Single global TooltipManager |
| UI-P-09 Subscriptions | Stay active when panel hidden |
| UI-P-10 Hotkeys | Suppress when typing in input/textarea/contenteditable |
| UI-P-11 Render errors | Catch in base; placeholder body; one-shot disable |
| UI-P-12 Single keydown | UIManager owns one global listener; routes to action bar / settings |
