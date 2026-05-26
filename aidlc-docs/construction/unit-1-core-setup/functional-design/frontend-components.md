# Unit 1 — Frontend Components

## Scene Component Hierarchy

```
Phaser.Game
├── BootScene (Phaser.Scene)
│   └── (no visible UI; transitions immediately)
│
├── PreloadScene (Phaser.Scene)
│   ├── LoadingBarBackground (Phaser.GameObjects.Image)
│   ├── LoadingBarFill (Phaser.GameObjects.Rectangle, width tweens with progress)
│   └── LoadingText (Phaser.GameObjects.BitmapText, "Loading...")
│
├── MainMenuScene (Phaser.Scene)
│   ├── BackgroundLayer (Phaser.GameObjects.TileSprite — starfield / castle silhouette)
│   ├── LogoSprite (Phaser.GameObjects.Image — "EverCrest" pixel art logo)
│   ├── ServerSelectTable (DOM overlay — HTML/CSS)
│   │   ├── TableHeader: "Server | Status | Population"
│   │   └── ServerRow: "EverCrest Live | Online | Solo"
│   ├── PlayButton (DOM overlay — HTML/CSS, EQ-styled wooden plaque)
│   ├── SidebarButtons (DOM overlay)
│   │   ├── Settings
│   │   ├── Credits
│   │   └── Quit
│   └── CharacterCreatorOverlay (DOM, hidden by default)
│       ├── ClassSelector (3 cards: Warrior, Magician, Druid)
│       ├── NameInput
│       └── ConfirmButton
│
├── GameScene (Phaser.Scene — created later by other units)
└── CombatScene (Phaser.Scene — created later by Unit 4)
```

---

## PreloadScene Component Details

### LoadingBar Layout
- Centered horizontally
- Y position: 60% of viewport height
- Width: 600px (fixed)
- Height: 24px
- Background: dark gray with 1px amber border
- Fill: amber (`#d4a017`) — matches EQ default UI accent color
- Animation: width updates as Phaser loader emits `progress` event (`0.0` → `1.0`)

### LoadingText
- Centered horizontally
- Y position: 56% of viewport height (above loading bar)
- Bitmap font: EQ-style pixel font, 32px
- Color: amber `#d4a017`
- Text: starts as "Loading..."; updates to show current file being loaded (e.g., "Loading classes.json...")

### Visual Theme
- Background: solid black (`#000000`)
- Subtle CRT scanline overlay (1px horizontal lines at 50% alpha, repeating every 3px) — togglable in settings

---

## MainMenuScene Component Details (Server-Select Style)

### Visual Layout

```
┌────────────────────────────────────────────────────────────────────┐
│                                                                    │
│                                                                    │
│                   ╔═════════════════════════╗                      │
│                   ║                         ║                      │
│                   ║       EverCrest         ║   <- pixel art logo  │
│                   ║                         ║                      │
│                   ╚═════════════════════════╝                      │
│                                                                    │
│       ┌──────────────────────────────────────────────────┐        │
│       │  SELECT A SERVER                                  │        │
│       │ ────────────────────────────────────────────────  │        │
│       │  Server Name       Status     Population         │        │
│       │ ────────────────────────────────────────────────  │        │
│       │  EverCrest Live    [Online]   Solo               │ <- row │
│       │ ────────────────────────────────────────────────  │        │
│       └──────────────────────────────────────────────────┘        │
│                                                                    │
│                                                                    │
│                  ┌─────────────────────────┐                       │
│                  │      Enter World        │ <- Play button        │
│                  └─────────────────────────┘                       │
│                                                                    │
│                                                                    │
│  [Settings]  [Credits]                                  [Quit]    │
│                                                                    │
└────────────────────────────────────────────────────────────────────┘
```

### Logo
- Pixel art `EverCrest` text logo (sprite asset)
- Position: centered horizontally, 15% from top
- Size: 480x96px

### Server Select Table
- DOM `<div class="server-select-panel">` styled with EQ chrome
- Border: 2px amber outline, dark stone background (`#1a1a1a`)
- Header row: "SELECT A SERVER" in pixel font, amber color
- Column headers: "Server Name | Status | Population"
- Single data row: "EverCrest Live | [Online green dot] | Solo"
  - Row is clickable: highlights on hover (amber tint background)
  - Selected by default on scene load
- Future-proof: additional rows can be added without code changes (drive from a config array)

### Play Button
- DOM `<button class="play-button">`
- Width: 280px, Height: 56px
- EQ-styled wooden plaque background (sprite-based CSS background)
- Text: dynamic
  - "Enter World" if `GameState.uiState.hasSave === true`
  - "Play EverCrest" if no save exists
- Click handler:
  - If save exists: `gameManager.loadGame()` → transition to GameScene
  - If no save: open CharacterCreatorOverlay (see below)
- Hover effect: amber glow (CSS box-shadow)
- Click effect: brief depress animation (transform: scale(0.98))

### Sidebar Buttons
- Bottom-left: `Settings`, `Credits`
- Bottom-right: `Quit`
- Style: smaller plaques, 120x40px
- Settings button: opens SettingsOverlay (volume sliders, scanline toggle, UI scale, font size)
- Credits button: opens CreditsOverlay (scrollable credits text)
- Quit button: shows confirmation modal "Are you sure you want to leave EverCrest?" — on confirm: `window.close()` (best effort; browsers may ignore)

### CharacterCreatorOverlay (DOM, hidden until shown)

```
┌─────────────────────────────────────────────────────────┐
│  CREATE A NEW CHARACTER                            [X]  │
│ ─────────────────────────────────────────────────────── │
│                                                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐               │
│  │          │  │          │  │          │               │
│  │ WARRIOR  │  │ MAGICIAN │  │  DRUID   │               │
│  │          │  │          │  │          │               │
│  │ STR/STA  │  │   INT    │  │   WIS    │               │
│  │          │  │          │  │          │               │
│  │ Stalwart │  │ Pet      │  │ Healer / │               │
│  │ tank...  │  │ caster.. │  │ nuker... │               │
│  └──────────┘  └──────────┘  └──────────┘               │
│                                                         │
│  Character Name: [_______________________]              │
│                                                         │
│                          [Cancel]  [Create Character]   │
└─────────────────────────────────────────────────────────┘
```

- 3 selectable class cards (200x300px each)
- Card selection: click highlights with amber border + glow
- Class description shown on selected card (from `ClassDefinition.description`)
- Name input: max 16 chars, alphanumeric + apostrophe (EQ-style names)
- Create button: disabled until both class and valid name selected
- On Create: `gameManager.startNewGame(classId, characterName)` → start GameScene

---

## Component Props and State

### MainMenuScene State
```typescript
interface MainMenuState {
  hasSave: boolean;              // from PersistenceSystem.hasSave()
  selectedServer: string;        // 'evercrest_live'
  characterCreatorOpen: boolean;
  settingsOpen: boolean;
  creditsOpen: boolean;
}
```

### CharacterCreatorOverlay Props
```typescript
interface CharacterCreatorProps {
  availableClasses: ClassDefinition[]; // from DataManager.getAllClasses()
  onCancel: () => void;
  onCreate: (classId: CharacterClassId, characterName: string) => void;
}

interface CharacterCreatorState {
  selectedClassId: CharacterClassId | null;
  characterName: string;
  nameError: string | null;        // 'Name too short', 'Name contains invalid characters'
}
```

### CharacterCreator Validation Rules
- Name: 3–16 characters
- Allowed characters: `[A-Za-z']` (EQ-style; first character must be uppercase letter)
- No two consecutive apostrophes
- Reserved names list: ['Admin', 'GM', 'Anonymous'] (rejected with error)

---

## User Interaction Flows

### Flow 1: First-Time Player (No Save)
1. Boot → Preload (~2s loading) → MainMenu opens
2. Server table shows "EverCrest Live" selected
3. Play button reads "Play EverCrest"
4. Player clicks Play → CharacterCreatorOverlay opens
5. Player clicks a class card → card highlights, description shows
6. Player types a name → name validation feedback
7. Player clicks "Create Character" → overlay closes, GameScene starts
8. AudioManager starts playing tutorial zone music (Surefall Glade) with 2000ms fade-in
9. UIManager renders all 7 EQ panels in default layout

### Flow 2: Returning Player (Save Exists)
1. Boot → Preload → MainMenu opens
2. Play button reads "Enter World"
3. Player clicks Play → `gameManager.loadGame()` runs save migration + integrity check
4. On success: GameScene starts with restored state
5. On corruption: `CorruptionModal` shown (Reset / Export Raw)
6. On migration failure: `MigrationFailedModal` shown (Reset / Export Broken)

### Flow 3: Settings Adjustment
1. Player clicks Settings in MainMenu (or in GameScene via UI panel)
2. SettingsOverlay opens with current values from `GameState.settings`
3. Player adjusts sliders/toggles → values applied live (via `AudioManager.applySettings()`)
4. Player closes overlay → settings persisted on next auto-save tick

---

## CSS Theme Tokens (Used by all DOM components)

```css
:root {
  --eq-bg-dark: #0a0a0a;
  --eq-bg-stone: #1a1a1a;
  --eq-bg-panel: #2a2a2a;
  --eq-border-amber: #d4a017;
  --eq-text-primary: #e8e8e8;
  --eq-text-amber: #d4a017;
  --eq-text-teal: #4ec9b0;
  --eq-text-faded: #888888;
  --eq-text-error: #d44a17;
  --eq-glow-amber: 0 0 8px rgba(212, 160, 23, 0.6);
  --eq-font-pixel: 'Press Start 2P', 'Courier New', monospace;
  --eq-font-body: 'IM Fell DW Pica', Georgia, serif;
}

.panel {
  background: var(--eq-bg-stone);
  border: 2px solid var(--eq-border-amber);
  box-shadow: var(--eq-glow-amber);
  color: var(--eq-text-primary);
  font-family: var(--eq-font-pixel);
}
```

---

## Accessibility (NFR-06)

- All buttons have visible focus rings (2px amber outline, 4px offset)
- Tab order: Play → Settings → Credits → Quit
- Enter key activates focused button
- Escape key closes CharacterCreatorOverlay / SettingsOverlay / CreditsOverlay
- All text meets WCAG 2.1 AA contrast on the EQ stone background:
  - Amber on dark stone: 7.2:1 ✓
  - White-gray on dark stone: 13.5:1 ✓
  - Teal on dark stone: 6.8:1 ✓
- Font size scales with `settings.display.fontSize` setting
- `reducedMotion` setting disables logo idle animation and music cross-fade pulsing
