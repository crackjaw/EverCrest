# Unit 5 — Frontend Components

## Toolbar (Top Strip)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [Char] [Inv] [Spells] [Log] [Map] [Buffs] [Target]    [Settings]         │
└──────────────────────────────────────────────────────────────────────────┘
```

- Fixed at top of viewport, 32px tall, full width
- Buttons toggle their associated panel
- Settings button opens `SettingsOverlay` (Q15)
- Always visible while in GameScene

CSS class: `evercrest-toolbar`.

---

## Panel Layout — Base Template

```
┌─ Panel Title ──────────────────[_][x]─┐  ← title bar (draggable)
│                                        │
│  panel content (subclass-specific)     │
│                                        │
│                                       ◢│  ← resize handle (bottom-right)
└────────────────────────────────────────┘
```

CSS classes:
- `.panel` (base; provides absolute positioning, border, background)
- `.panel-title-bar` (drag handle)
- `.panel-controls` (minimize + close)
- `.panel-body` (subclass content)
- `.panel-resize-handle`

---

## CharacterSheetPanel

ASCII mockup with body silhouette (Q6 = A):

```
┌─ Character Sheet ─────────[_][x]─┐
│  Aenor — Warrior — Level 12      │
│  XP: 8,432 / 11,180  ████░░  72% │
│                                   │
│  ┌──────────────────────────────┐ │
│  │       [HEAD] [FACE]          │ │
│  │  [SHL]  ╔═══╗  [SHL]         │ │
│  │  [BCK]  ║ ☻ ║  [NCK]         │ │
│  │  [PRI]  ║   ║  [SEC]         │ │
│  │  [ARM]  ║   ║  [WST]         │ │
│  │  [WRL]  ╚═══╝  [WRR]         │ │
│  │  [HND]  [CHE]  [RNG L][RNG R]│ │
│  │  [EAR L][LEG][EAR R]          │ │
│  │  [FOOT][CHARM][RNG]           │ │
│  └──────────────────────────────┘ │
│                                   │
│  Stats:                           │
│   STR 75 (+0)   STA 80 (+2)       │
│   INT 60 (+0)   WIS 65 (+0)       │
│   AGI 70 (+1)   DEX 70 (+1)       │
│   CHA 65 (+0)                     │
│  HP: 348/348   MP: 0/0   AC: 24   │
│                                   │
│  Unallocated Points: 6            │
│  [+STR] [+STA] [+AGI] ... [Confirm]│
└───────────────────────────────────┘
```

**Props / State**:
```typescript
interface CharacterSheetPanelState {
  pendingAllocations: Partial<Record<CharacterStat, number>>;  // Pattern CH-08
}
```

**Subscribes**: STAT_CHANGED, LEVEL_UP, ITEM_LOOTED

**User interactions**:
- Click stat allocation `+` button → adds to `pendingAllocations` (preview)
- Click "Confirm" → calls `characterSystem.allocateStatPoints(pending)`
- Click any equipment slot → opens item context menu (unequip / inspect)

---

## InventoryPanel

ASCII mockup with two-section view (Q5 = A):

```
┌─ Inventory ──────────────────────[_][x]┐
│                          Copper: 1,247  │
│                                          │
│  Containers:                             │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐             │
│  │BAG ││ -- ││ -- ││ -- │                │
│  │ 8  ││    ││    ││    │                │
│  └────┘ └────┘ └────┘ └────┘             │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐             │
│  │ -- ││ -- ││ -- ││ -- │                │
│  └────┘ └────┘ └────┘ └────┘             │
│                                          │
│  ─── Selected Bag (slot 0): ───          │
│  ┌─┐ ┌─┐ ┌─┐ ┌─┐                         │
│  │R│ │L│ │ │ │ │                         │
│  └─┘ └─┘ └─┘ └─┘                         │
│  ┌─┐ ┌─┐ ┌─┐ ┌─┐                         │
│  │ │ │ │ │ │ │ │                         │
│  └─┘ └─┘ └─┘ └─┘                         │
└──────────────────────────────────────────┘
```

**Subscribes**: ITEM_LOOTED, STAT_CHANGED (equipment changes)

**User interactions**:
- Click top container slot → selects bag (updates `selectedInventoryContainerIndex`)
- Click bag sub-slot → context menu (equip / drop / inspect)
- Drag item to character sheet equipment slot → `characterSystem.equip(loc, slot)`

---

## SpellBookPanel

ASCII mockup with three-section layout (Q10 = B):

```
┌─ Spell Book ──────────────────────[_][x]┐
│                                          │
│  Memorized:                              │
│  [1][2][3][4][5][6][7][8][9]             │
│   B   *   *                              │
│                                          │
│  ─── Known Spells (Druid) ───            │
│  [▼] Level 1                             │
│      • Minor Heal                        │
│      • Thorns                            │
│  [▼] Level 6                             │
│      • Strike of Nature                  │
│  [▶] Level 10                            │
│  [▶] Level 18                            │
│                                          │
│  ─── Spell Preview ───                   │
│  Minor Heal                              │
│  Soothe minor wounds.                    │
│  Heal: 14-22                             │
│  Mana: 10  Cast: 2.0s  Cooldown: 0s      │
└──────────────────────────────────────────┘
```

**Subscribes**: LEVEL_UP, STAT_CHANGED

**User interactions**:
- Drag spell from list → memorized slot
- Click memorized slot → unmemorize
- Click spell in list → updates preview at bottom
- Double-click memorized slot → calls `combatEngine.castSpell(slot)` (in-combat shortcut)

---

## CombatLogPanel

ASCII mockup with filter strip (Q3 + Q4):

```
┌─ Combat Log ─────────────────────[_][x]┐
│ [✓]Hits [✓]Misses [✓]Spells [✓]Loot     │
│ [✓]XP   [✓]System                       │
├──────────────────────────────────────────┤
│ [12:34:01] You hit goblin warrior for 14│
│ [12:34:01] Goblin warrior misses you.    │
│ [12:34:02] You hit goblin warrior for 11│
│ [12:34:02] Goblin warrior hits you for 6│
│ [12:34:03] You have slain goblin warrior │
│ [12:34:03] You gained 110 experience.    │
│ [12:34:04] You loot: gnoll_fang          │
│ ...                                       │
└──────────────────────────────────────────┘
```

**Subscribes**: COMBAT_HIT, COMBAT_MISS, COMBAT_SPELL, SPELL_CAST_STARTED, SPELL_CAST_COMPLETED, ITEM_LOOTED, XP_GAINED, LEVEL_UP, ZONE_CHANGED

---

## BuffBarPanel

ASCII mockup (Q7 = B):

```
┌─ Buffs ──────────────────────────[_][x]┐
│  ┌───┐ ┌───┐ ┌───┐                      │
│  │ ☆ │ │ ▲ │ │ ✦ │                      │
│  │7:42│ │5:19│ │0:48│                    │
│  └───┘ └───┘ └───┘                      │
└──────────────────────────────────────────┘
```

- Icons in a horizontal row
- Small remaining-time text below each icon (MM:SS format)
- Hover any icon → tooltip with full buff name + effects
- Ticks every 1 second to refresh time text

**Subscribes**: BUFF_APPLIED, BUFF_EXPIRED; setInterval(1000) for time refresh

---

## TargetWindow

ASCII mockup:

```
┌─ Target ─────────────────────────[_][x]┐
│  a goblin warrior              Lvl 10  │
│  [yellow]                              │
│  HP: ████████████░░░░░░░ 62%           │
│  ─ Faction: gnolls                     │
└─────────────────────────────────────────┘
```

- Header: mob name + level
- Con color label (yellow text in this example)
- HP bar (color = current/max as a gradient)
- Faction (if shown)
- If no target: "No target" placeholder

**Subscribes**: COMBAT_STARTED, COMBAT_ENDED, COMBAT_HIT, COMBAT_MOB_DIED, DAMAGE_DEALT

---

## MiniMapPanel

ASCII mockup (Q9 = D):

```
┌─ Mini-Map ────────────────────────[_][x]┐
│ ┌────────────────────────────────────┐  │
│ │       Blackburrow                  │  │
│ │                                    │  │
│ │      ·                             │  │
│ │             ·       ·              │  │
│ │                                    │  │
│ │                ▲                   │  │
│ │       ◄                            │  │
│ │              (player)              │  │
│ │                                    │  │
│ │   ·                                │  │
│ └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

- Zone background (or solid color in v1.0 without art)
- `▲` = player position (center for v1.0)
- `·` = mob dots
- `◄` `▲` etc. = zone exit markers at edges (one per connection)

Uses `<canvas>` for rendering (Phaser does NOT manage this canvas).

**Subscribes**: ZONE_CHANGED, MOB_SPAWNED, MOB_DESPAWNED, COMBAT_MOB_DIED

---

## DeathModal

Full-screen blocking overlay (Q11 = A):

```
┌────────────────────────────────────────────────────────────────────┐
│                                                                    │
│                       ╔═══════════════════╗                        │
│                       ║                   ║                        │
│                       ║   You have died.  ║                        │
│                       ║                   ║                        │
│                       ║   XP debt: 8,432  ║                        │
│                       ║                   ║                        │
│                       ║    [Respawn]      ║                        │
│                       ║                   ║                        │
│                       ╚═══════════════════╝                        │
│                                                                    │
└────────────────────────────────────────────────────────────────────┘
```

- Modal blocker covers entire viewport
- Centered panel with title, message, single Respawn button
- 10s safety auto-resume (NFR-U4-RESIL-03)

---

## Settings (mid-game)

Reuses existing `SettingsOverlay` from Unit 1. No new component needed.

---

## CombatScene Action Bar (Q13 = A — Phaser GameObject)

Inside CombatScene (Unit 4), the placeholder "IN COMBAT" text is replaced by a row of 9 spell slot buttons rendered as Phaser GameObjects (sprites + text):

```
┌─────────────────────────────────────────────────────┐  ← Phaser canvas
│                                                     │
│              GAME WORLD CONTENT                     │
│                                                     │
│  ┌─┐┌─┐┌─┐┌─┐┌─┐┌─┐┌─┐┌─┐┌─┐                       │
│  │1││2││3││4││5││6││7││8││9│  ← action bar          │
│  └─┘└─┘└─┘└─┘└─┘└─┘└─┘└─┘└─┘                       │
└─────────────────────────────────────────────────────┘
```

Each slot:
- Border (8x8 rounded rectangle) — Phaser Graphics
- Icon sprite (spell.spriteKey)
- "1"..."9" hotkey number in corner
- Cooldown dimmer overlay (translucent black; height = pct of cooldown remaining)
- Click handler: `combatEngine.castSpell(slotIndex)`

Hotkeys: number keys 1-9 trigger the corresponding slot (subscribed by CombatScene).

---

## CSS Theme Tokens

Existing theme from Unit 1 (`src/styles/theme.css`) is sufficient. Unit 5 adds:

```css
/* src/styles/toolbar.css */
.evercrest-toolbar {
  position: fixed;
  top: 0; left: 0; right: 0;
  height: 32px;
  background: var(--eq-bg-stone);
  border-bottom: 1px solid var(--eq-border-amber);
  display: flex;
  align-items: center;
  padding: 0 8px;
  gap: 4px;
  z-index: 50;
}

.evercrest-toolbar button {
  padding: 4px 12px;
  font-size: 10px;
}

.evercrest-toolbar .settings-button {
  margin-left: auto;
}

/* src/styles/combat-log.css */
.combat-log-filter-row {
  display: flex;
  gap: 8px;
  padding: 4px 8px;
  border-bottom: 1px solid var(--eq-border-dim);
  font-size: 10px;
}

.combat-log-messages {
  overflow-y: auto;
  flex: 1;
  padding: 4px 8px;
  font-family: 'Courier New', monospace;
  font-size: 11px;
}

.combat-log-msg-hits_to_mob { color: var(--eq-text-primary); }
.combat-log-msg-hits_from_mob { color: var(--eq-text-error); }
.combat-log-msg-miss_by_you, .combat-log-msg-miss_by_mob { color: var(--eq-text-faded); }
.combat-log-msg-spell_cast, .combat-log-msg-spell_hit { color: var(--eq-text-teal); }
.combat-log-msg-loot, .combat-log-msg-xp { color: var(--eq-text-amber); }
.combat-log-msg-system { color: var(--eq-text-success); }
```

---

## Accessibility (continued from Unit 1 NFR-06)

- Tab order: toolbar buttons → currently-focused panel
- Each panel's title bar is keyboard-focusable
- Hotkeys (besides 1-9 in CombatScene): Escape (settings mid-game), Tab (cycle panels)
- All buttons have visible focus rings
- Color contrast verified: all combat log colors meet WCAG 2.1 AA on dark stone bg
