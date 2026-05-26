let activeOverlay: HTMLElement | null = null;

const SEEN_KEY = 'evercrest_help_seen';

const SECTIONS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'Combat',
    rows: [
      ['Tab', 'Cycle to the next mob target (Shift+Tab = previous)'],
      ['Click a mob', 'Target it directly; engages combat if you weren\'t already'],
      ['1 – 9', 'Cast the spell in that hotbar slot'],
      ['Right-click target', 'Switch focus mid-combat without ending the fight'],
    ],
  },
  {
    title: 'Inventory & Gear',
    rows: [
      ['Right-click an item', 'Equip / unequip'],
      ['Double-click an item', 'Same as right-click'],
      ['Hover an item', 'See full stats, requirements, lore'],
      ['Vendor button', 'Sell unwanted loot to the wandering merchant'],
    ],
  },
  {
    title: 'World',
    rows: [
      ['Map panel exits', 'Click an exit button to travel to a connected zone'],
      ['Combat ends regen', 'HP/MP only tick back up when you\'re out of combat'],
      ['Mobs respawn', 'Each zone repopulates its mob pool on its own timer'],
    ],
  },
  {
    title: 'Progression',
    rows: [
      ['Auto panel', 'Spend Automation Points (AP) on auto-attack, camp script, and other idle helpers'],
      ['Prestige panel', 'At level 50 you can ascend, resetting level but earning Planar Shards'],
      ['Esc', 'Open Settings (audio, CRT effect, UI reset, save export)'],
    ],
  },
];

export const HelpOverlay = {
  show(): void {
    if (activeOverlay) return;

    const overlay = document.createElement('div');
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'help-overlay');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel help-panel';

    const heading = document.createElement('h2');
    heading.textContent = 'How to Play';
    panel.appendChild(heading);

    for (const section of SECTIONS) {
      const sectionEl = document.createElement('div');
      sectionEl.className = 'help-section';
      const sectionTitle = document.createElement('h3');
      sectionTitle.textContent = section.title;
      sectionEl.appendChild(sectionTitle);
      const table = document.createElement('div');
      table.className = 'help-table';
      for (const [shortcut, desc] of section.rows) {
        const row = document.createElement('div');
        row.className = 'help-row';
        const kbd = document.createElement('span');
        kbd.className = 'help-kbd';
        kbd.textContent = shortcut;
        row.appendChild(kbd);
        const text = document.createElement('span');
        text.className = 'help-desc';
        text.textContent = desc;
        row.appendChild(text);
        table.appendChild(row);
      }
      sectionEl.appendChild(table);
      panel.appendChild(sectionEl);
    }

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Got it';
    closeBtn.setAttribute('data-testid', 'help-close');
    closeBtn.addEventListener('click', () => HelpOverlay.hide());
    buttonRow.appendChild(closeBtn);
    panel.appendChild(buttonRow);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;
    markSeen();
  },

  hide(): void {
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  },

  hasBeenSeen(): boolean {
    try {
      return localStorage.getItem(SEEN_KEY) === 'true';
    } catch {
      return false;
    }
  },

  showIfFirstTime(): void {
    if (!HelpOverlay.hasBeenSeen()) HelpOverlay.show();
  },
};

function markSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, 'true');
  } catch {
    // ignore quota errors
  }
}
