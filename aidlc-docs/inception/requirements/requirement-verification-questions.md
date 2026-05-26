# EverCrest — Requirements Verification Questions

Please answer each question by filling in the letter choice after the `[Answer]:` tag.
If none of the options match your needs, choose the last option (Other) and describe your preference.

Let me know when you're done and I'll proceed with requirements generation.

---

## Question 1
What platform should EverCrest target?

A) Web browser (HTML/CSS/JavaScript — playable in any browser, no install)
B) Desktop application (Electron or similar — downloadable app)
C) Mobile (iOS/Android)
D) Web browser (primary) + Mobile-responsive (secondary)
E) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 2
What visual style should the game use to evoke the mid-90s EverQuest aesthetic?

A) Text-based / ASCII art UI — terminals, DOS-style panels, monospace fonts, amber/green color palette
B) Pixel art — low-res sprites, dithered backgrounds, CRT scanline effects
C) Realistic retro recreation — mimicking EverQuest's actual early 3D/isometric look with modern HTML/CSS
D) Hybrid — pixel art characters/icons with a text-heavy UI (closest to classic EQ character sheets and zone maps)
E) Other (please describe after [Answer]: tag below)

[Answer]: D

---

## Question 3
What is the core incremental gameplay loop? (Select the best match)

A) Click to fight enemies → gain XP/loot → level up → unlock new zones/abilities (classic idle RPG)
B) Passive resource generation (mana, gold, faction) → spend resources on upgrades → automation unlocks over time (idle/clicker)
C) Active combat with cooldown abilities → party/guild formation → guild progression over time
D) Hybrid — starts as active clicker, transitions to idle/passive as player progresses
E) Other (please describe after [Answer]: tag below)

[Answer]: D

---

## Question 4
Which EverQuest-inspired systems should be included? (Choose the most important set)

A) Core only — Classes, Levels (1–60), Zones, basic Skills/Spells, Experience Points
B) Standard — All of A + Factions, Guilds, Bazaar/Trading, Grouping
C) Expanded — All of B + Alternate Advancement (AA points), Raid content, Epic Quests, Server Events
D) Full homage — All of C + Class-specific epic weapons, necromancer/druid/wizard distinctions, lore quests, Plane of Time endgame
E) Other (please describe after [Answer]: tag below)

[Answer]: D

---

## Question 5
How should player progress be saved?

A) Browser localStorage only — no server, instant play, no account needed
B) Simple backend with user accounts — username/password, progress stored in a database
C) Single-player file export/import — player can download a save file and reload it later
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 6
Should the game be single-player or have multiplayer/social elements?

A) Purely single-player — offline incremental, no interaction with other players
B) Single-player with social leaderboards — compete against others via score/progress rankings
C) Asynchronous multiplayer — guilds, shared world events, player-driven bazaar, but no real-time interaction
D) Real-time multiplayer — players interact live (grouping, trading, chat)
E) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 7
What technology stack do you prefer for implementation?

A) Vanilla HTML/CSS/JavaScript — no frameworks, maximum EQ-era authenticity
B) React + TypeScript — component-based UI, strong typing, modern tooling
C) Vue.js + TypeScript — lighter weight, good for game UIs
D) Svelte + TypeScript — minimal runtime overhead, fast
E) Other (please describe after [Answer]: tag below)

[Answer]: E hostable via github pages using the phaser framework

---

## Question 8
Should the game include audio (sound effects and/or music)?

A) Yes — retro MIDI-style music and 8-bit/retro sound effects
B) Sound effects only — no background music
C) No audio — silent, visual only
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 9
What is the intended scope for the initial release (v1.0)?

A) Vertical slice / prototype — 1-3 classes, 3-5 zones, core loop only, proof-of-concept
B) Early access — 6+ classes, 10+ zones, full core loop, basic progression, minimal endgame
C) Full launch — all planned classes and zones, complete progression from level 1 to level cap, endgame content
D) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 10
Should the game have a prestige / reincarnation system (common in incremental games)?

A) Yes — "True Box" server reset: restart with permanent bonuses after reaching max level
B) Yes — "Plane of Power" ascension: unlock a parallel prestige track at endgame without resetting
C) No — linear progression only, no prestige loop
D) Other (please describe after [Answer]: tag below)

[Answer]: B

---

## Question: Security Extensions
Should security extension rules be enforced for this project?

A) Yes — enforce all SECURITY rules as blocking constraints (recommended for production-grade applications)
B) No — skip all SECURITY rules (suitable for PoCs, prototypes, and experimental projects)
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question: Property-Based Testing Extension
Should property-based testing (PBT) rules be enforced for this project?

A) Yes — enforce all PBT rules as blocking constraints (recommended for projects with business logic, data transformations, serialization, or stateful components)
B) Partial — enforce PBT rules only for pure functions and serialization round-trips (suitable for projects with limited algorithmic complexity)
C) No — skip all PBT rules (suitable for simple CRUD applications, UI-only projects, or thin integration layers with no significant business logic)
X) Other (please describe after [Answer]: tag below)

[Answer]: A
