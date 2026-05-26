import type { GameManager } from '@/boot/GameManager';
import {
  type ClassDefinition,
  type CharacterClassId,
  type ItemDefinition,
  type MobDefinition,
  type SpellDefinition,
  type ZoneDefinition,
} from '@/data/types';
import { buildItemSprite } from '../helpers/itemSprite';

let activeOverlay: HTMLElement | null = null;
let gameManager: GameManager | null = null;
let detailPaneEl: HTMLElement | null = null;
let entryListEl: HTMLElement | null = null;
let currentCategory: CategoryId = 'classes';

type CategoryId = 'classes' | 'zones' | 'mobs' | 'items' | 'spells';

const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'classes', label: 'Classes' },
  { id: 'zones', label: 'Zones' },
  { id: 'mobs', label: 'Mobs' },
  { id: 'items', label: 'Items' },
  { id: 'spells', label: 'Spells' },
];

export const WikiOverlay = {
  show(gm: GameManager): void {
    if (activeOverlay) return;
    gameManager = gm;

    const overlay = document.createElement('div');
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'wiki-overlay');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel wiki-panel';

    const heading = document.createElement('h2');
    heading.textContent = 'EverCrest Wiki';
    panel.appendChild(heading);

    const body = document.createElement('div');
    body.className = 'wiki-body';

    const sidebar = document.createElement('div');
    sidebar.className = 'wiki-sidebar';

    const catNav = document.createElement('div');
    catNav.className = 'wiki-categories';
    for (const cat of CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wiki-category';
      btn.setAttribute('data-testid', `wiki-cat-${cat.id}`);
      btn.textContent = cat.label;
      btn.addEventListener('click', () => setCategory(cat.id));
      btn.dataset.catId = cat.id;
      catNav.appendChild(btn);
    }
    sidebar.appendChild(catNav);

    entryListEl = document.createElement('div');
    entryListEl.className = 'wiki-entry-list';
    sidebar.appendChild(entryListEl);

    body.appendChild(sidebar);

    detailPaneEl = document.createElement('div');
    detailPaneEl.className = 'wiki-detail';
    body.appendChild(detailPaneEl);

    panel.appendChild(body);

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close';
    closeBtn.setAttribute('data-testid', 'wiki-close');
    closeBtn.addEventListener('click', () => WikiOverlay.hide());
    buttonRow.appendChild(closeBtn);
    panel.appendChild(buttonRow);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;
    setCategory('classes');
  },

  hide(): void {
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
    gameManager = null;
    detailPaneEl = null;
    entryListEl = null;
  },
};

function setCategory(cat: CategoryId): void {
  currentCategory = cat;
  if (!activeOverlay) return;
  // Mark active
  const allCats = activeOverlay.querySelectorAll<HTMLButtonElement>('.wiki-category');
  allCats.forEach((b) => b.classList.toggle('active', b.dataset.catId === cat));
  buildEntryList();
  // Open first entry by default
  const firstBtn = entryListEl?.querySelector<HTMLButtonElement>('button[data-entry-id]');
  if (firstBtn) firstBtn.click();
}

function buildEntryList(): void {
  if (!entryListEl || !gameManager) return;
  entryListEl.textContent = '';
  const dm = gameManager.dataManager;

  const append = (id: string, label: string, openFn: () => void): void => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wiki-entry';
    btn.dataset.entryId = id;
    btn.textContent = label;
    btn.setAttribute('data-testid', `wiki-entry-${id}`);
    btn.addEventListener('click', () => {
      entryListEl?.querySelectorAll('.wiki-entry').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      openFn();
    });
    entryListEl!.appendChild(btn);
  };

  switch (currentCategory) {
    case 'classes':
      for (const cls of dm.getAllClasses()) {
        append(`cls-${cls.id}`, capitalize(cls.id), () => renderClass(cls));
      }
      break;
    case 'zones':
      for (const z of dm.getAllZones()) {
        append(`zone-${z.id}`, z.name, () => renderZone(z));
      }
      break;
    case 'mobs':
      for (const m of dm.getAllMobs().sort((a, b) => a.level - b.level)) {
        append(`mob-${m.id}`, `${m.name} (L${m.level})`, () => renderMob(m));
      }
      break;
    case 'items':
      for (const it of dm.getAllItems().sort(itemSortFn)) {
        append(`item-${it.id}`, it.name, () => renderItem(it));
      }
      break;
    case 'spells':
      for (const s of dm.getAllSpells().sort((a, b) => a.levelRequired - b.levelRequired)) {
        append(`spell-${s.id}`, `${s.name} (L${s.levelRequired})`, () => renderSpell(s));
      }
      break;
  }
}

function itemSortFn(a: ItemDefinition, b: ItemDefinition): number {
  const rarOrder: Record<string, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  return (rarOrder[a.rarity] ?? 0) - (rarOrder[b.rarity] ?? 0) || a.name.localeCompare(b.name);
}

// ─────────────────────────── Renderers ───────────────────────────

function renderClass(cls: ClassDefinition): void {
  if (!detailPaneEl) return;
  detailPaneEl.textContent = '';
  detailPaneEl.appendChild(heading(capitalize(cls.id)));

  const stats = document.createElement('div');
  stats.className = 'wiki-section';
  stats.appendChild(subhead('Base Stats'));
  stats.appendChild(kvTable([
    ['STR', cls.baseStats.str],
    ['STA', cls.baseStats.sta],
    ['INT', cls.baseStats.int],
    ['WIS', cls.baseStats.wis],
    ['AGI', cls.baseStats.agi],
    ['DEX', cls.baseStats.dex],
    ['CHA', cls.baseStats.cha],
  ]));
  detailPaneEl.appendChild(stats);

  const allowed = document.createElement('div');
  allowed.className = 'wiki-section';
  allowed.appendChild(subhead('Restrictions'));
  allowed.appendChild(kvTable([
    ['Armor', cls.armorRestrictions.join(', ') || 'none'],
    ['Weapons', cls.weaponRestrictions.join(', ') || 'none'],
    ['Mana User', cls.manaUser ? 'Yes' : 'No'],
  ]));
  detailPaneEl.appendChild(allowed);

  const spells = document.createElement('div');
  spells.className = 'wiki-section';
  spells.appendChild(subhead('Starting Spells'));
  if (cls.startingSpells.length === 0) {
    spells.appendChild(textRow('No starting spells (this class learns via training/drops).'));
  } else {
    const list = document.createElement('div');
    list.className = 'wiki-chip-row';
    for (const id of cls.startingSpells) {
      const def = gameManager?.dataManager.getSpell(id);
      if (def) list.appendChild(linkChip(def.name, () => jumpTo('spells', `spell-${def.id}`)));
    }
    spells.appendChild(list);
  }
  detailPaneEl.appendChild(spells);
}

function renderZone(z: ZoneDefinition): void {
  if (!detailPaneEl) return;
  detailPaneEl.textContent = '';
  detailPaneEl.appendChild(heading(z.name));

  if (z.description) detailPaneEl.appendChild(paragraph(z.description));

  detailPaneEl.appendChild(kvTable([
    ['Level Range', `${z.levelRange.min}–${z.levelRange.max}`],
    ['Tutorial Zone', z.isTutorial ? 'Yes' : 'No'],
  ]));

  if (z.connections.length > 0) {
    const exits = document.createElement('div');
    exits.className = 'wiki-section';
    exits.appendChild(subhead('Exits'));
    const list = document.createElement('div');
    list.className = 'wiki-chip-row';
    for (const c of z.connections) {
      const target = gameManager?.dataManager.getZone(c.toZoneId);
      const label = target?.name ?? c.toZoneId;
      const unlock = c.unlockCondition?.type === 'level'
        ? ` (req L${c.unlockCondition.requiredLevel})`
        : '';
      list.appendChild(linkChip(`${label}${unlock}`, () => jumpTo('zones', `zone-${c.toZoneId}`)));
    }
    exits.appendChild(list);
    detailPaneEl.appendChild(exits);
  }

  const mobs = gameManager?.dataManager.getMobsForZone(z.id) ?? [];
  if (mobs.length > 0) {
    const mobsSection = document.createElement('div');
    mobsSection.className = 'wiki-section';
    mobsSection.appendChild(subhead('Mobs'));
    const list = document.createElement('div');
    list.className = 'wiki-chip-row';
    for (const m of mobs) {
      list.appendChild(linkChip(`${m.name} L${m.level}`, () => jumpTo('mobs', `mob-${m.id}`)));
    }
    mobsSection.appendChild(list);
    detailPaneEl.appendChild(mobsSection);
  }
}

function renderMob(m: MobDefinition): void {
  if (!detailPaneEl) return;
  detailPaneEl.textContent = '';
  detailPaneEl.appendChild(heading(m.name));

  detailPaneEl.appendChild(kvTable([
    ['Level', m.level],
    ['HP', m.hp],
    ['Damage', `${m.damageRange.min}–${m.damageRange.max}`],
    ['XP Reward', m.xpReward],
    ['Respawn', `${m.respawnSeconds}s`],
    ['Aggressive', m.aggro ? 'Yes' : 'No'],
  ]));

  // Where it spawns
  const zonesWithMob = (gameManager?.dataManager.getAllZones() ?? []).filter((z) =>
    z.mobPool.some((p) => p.mobId === m.id),
  );
  if (zonesWithMob.length > 0) {
    const where = document.createElement('div');
    where.className = 'wiki-section';
    where.appendChild(subhead('Spawns In'));
    const list = document.createElement('div');
    list.className = 'wiki-chip-row';
    for (const z of zonesWithMob) {
      list.appendChild(linkChip(z.name, () => jumpTo('zones', `zone-${z.id}`)));
    }
    where.appendChild(list);
    detailPaneEl.appendChild(where);
  }

  // Loot
  const loot = gameManager?.dataManager.getLootTable(m.lootTableId);
  if (loot) {
    const section = document.createElement('div');
    section.className = 'wiki-section';
    section.appendChild(subhead('Loot'));
    if (loot.goldRange && loot.goldRange.max > 0) {
      section.appendChild(textRow(`Gold: ${loot.goldRange.min}–${loot.goldRange.max} cp`));
    }
    const allDrops = [
      ...loot.guaranteedDrops.map((d) => ({ id: d.itemId, label: 'guaranteed' })),
      ...loot.randomDrops.map((d) => ({ id: d.itemId, label: `${Math.round(d.chance * 100)}%` })),
      ...loot.rareDrops.map((d) => ({ id: d.itemId, label: `rare ${Math.round(d.chance * 100)}%` })),
    ];
    const list = document.createElement('div');
    list.className = 'wiki-loot-list';
    for (const d of allDrops) {
      const def = gameManager?.dataManager.getItem(d.id);
      if (!def) continue;
      list.appendChild(lootRow(def, d.label));
    }
    if (allDrops.length === 0) section.appendChild(textRow('No drops'));
    section.appendChild(list);
    detailPaneEl.appendChild(section);
  }
}

function renderItem(it: ItemDefinition): void {
  if (!detailPaneEl) return;
  detailPaneEl.textContent = '';

  const header = document.createElement('div');
  header.className = 'wiki-item-header';
  const sprite = document.createElement('div');
  sprite.className = 'wiki-item-sprite';
  sprite.appendChild(buildItemSprite(it));
  header.appendChild(sprite);
  const title = document.createElement('div');
  const name = document.createElement('div');
  name.className = `wiki-item-name rarity-${it.rarity}`;
  name.textContent = it.name;
  title.appendChild(name);
  const sub = document.createElement('div');
  sub.className = 'wiki-item-sub';
  sub.textContent = `${capitalize(it.rarity)}  ·  ${it.itemType}${it.weaponType ? ' / ' + it.weaponType : ''}${it.armorType ? ' / ' + it.armorType : ''}`;
  title.appendChild(sub);
  header.appendChild(title);
  detailPaneEl.appendChild(header);

  if (it.lore) detailPaneEl.appendChild(paragraph(it.lore));

  const rows: [string, string | number][] = [];
  if (it.damage) rows.push(['Damage', `${it.damage.min}–${it.damage.max} (delay ${(it.damage.delayMs / 1000).toFixed(1)}s)`]);
  for (const [stat, val] of Object.entries(it.stats ?? {})) {
    if (val) rows.push([stat.toUpperCase(), `${val >= 0 ? '+' : ''}${val}`]);
  }
  if (it.hpBonus) rows.push(['HP', `+${it.hpBonus}`]);
  if (it.manaBonus) rows.push(['MP', `+${it.manaBonus}`]);
  if (it.acBonus) rows.push(['AC', `+${it.acBonus}`]);
  rows.push(['Slot', it.slot]);
  if (it.classRestrictions.length > 0) rows.push(['Classes', it.classRestrictions.join(', ')]);
  rows.push(['Level Required', it.levelRequirement]);
  rows.push(['Weight', it.weight]);
  rows.push(['Sell Price', `${it.sellPrice} cp`]);
  if (it.noDrop) rows.push(['NO DROP', 'Yes']);
  if (it.bagSlots) rows.push(['Bag Slots', it.bagSlots]);
  detailPaneEl.appendChild(kvTable(rows));

  // Where it drops
  const sources = (gameManager?.dataManager.getAllMobs() ?? []).filter((m) => {
    const lt = gameManager?.dataManager.getLootTable(m.lootTableId);
    if (!lt) return false;
    return [
      ...lt.guaranteedDrops.map((d) => d.itemId),
      ...lt.randomDrops.map((d) => d.itemId),
      ...lt.rareDrops.map((d) => d.itemId),
    ].includes(it.id);
  });
  if (sources.length > 0) {
    const section = document.createElement('div');
    section.className = 'wiki-section';
    section.appendChild(subhead('Dropped By'));
    const list = document.createElement('div');
    list.className = 'wiki-chip-row';
    for (const m of sources) {
      list.appendChild(linkChip(`${m.name} L${m.level}`, () => jumpTo('mobs', `mob-${m.id}`)));
    }
    section.appendChild(list);
    detailPaneEl.appendChild(section);
  }
}

function renderSpell(s: SpellDefinition): void {
  if (!detailPaneEl) return;
  detailPaneEl.textContent = '';
  detailPaneEl.appendChild(heading(s.name));
  if (s.description) detailPaneEl.appendChild(paragraph(s.description));

  const rows: [string, string | number][] = [
    ['Required Level', s.levelRequired],
    ['Effect', s.effectType],
    ['Target', s.targetType],
    ['Mana Cost', s.manaCost],
    ['Cast Time', `${(s.castTimeMs / 1000).toFixed(1)}s`],
    ['Cooldown', `${(s.cooldownMs / 1000).toFixed(1)}s`],
  ];
  if (s.damageRange) rows.push(['Damage', `${s.damageRange.min}–${s.damageRange.max}`]);
  if (s.healRange) rows.push(['Heal', `${s.healRange.min}–${s.healRange.max}`]);
  if (s.damageType) rows.push(['Damage Type', s.damageType]);
  if (s.buffDuration) rows.push(['Duration', `${(s.buffDuration / 1000).toFixed(0)}s`]);
  if (s.recurringTick) {
    rows.push(['Ticks', `${s.recurringTick.ticks} every ${(s.recurringTick.intervalMs / 1000).toFixed(1)}s`]);
  }
  detailPaneEl.appendChild(kvTable(rows));

  if (s.classRestrictions.length > 0) {
    const cls = document.createElement('div');
    cls.className = 'wiki-section';
    cls.appendChild(subhead('Available To'));
    const list = document.createElement('div');
    list.className = 'wiki-chip-row';
    for (const c of s.classRestrictions) {
      list.appendChild(linkChip(capitalize(c), () => jumpTo('classes', `cls-${c}`)));
    }
    cls.appendChild(list);
    detailPaneEl.appendChild(cls);
  }
}

// ─────────────────────────── Helpers ───────────────────────────

function heading(text: string): HTMLElement {
  const h = document.createElement('h3');
  h.className = 'wiki-detail-heading';
  h.textContent = text;
  return h;
}

function subhead(text: string): HTMLElement {
  const h = document.createElement('h4');
  h.className = 'wiki-subhead';
  h.textContent = text;
  return h;
}

function paragraph(text: string): HTMLElement {
  const p = document.createElement('p');
  p.className = 'wiki-paragraph';
  p.textContent = text;
  return p;
}

function kvTable(rows: [string, string | number][]): HTMLElement {
  const table = document.createElement('div');
  table.className = 'wiki-kv';
  for (const [k, v] of rows) {
    const row = document.createElement('div');
    row.className = 'wiki-kv-row';
    const keyEl = document.createElement('span');
    keyEl.className = 'wiki-kv-key';
    keyEl.textContent = k;
    row.appendChild(keyEl);
    const valEl = document.createElement('span');
    valEl.className = 'wiki-kv-val';
    valEl.textContent = String(v);
    row.appendChild(valEl);
    table.appendChild(row);
  }
  return table;
}

function textRow(text: string): HTMLElement {
  const r = document.createElement('div');
  r.className = 'wiki-text-row';
  r.textContent = text;
  return r;
}

function linkChip(text: string, onClick: () => void): HTMLElement {
  const a = document.createElement('button');
  a.type = 'button';
  a.className = 'wiki-link';
  a.textContent = text;
  a.addEventListener('click', onClick);
  return a;
}

function lootRow(def: ItemDefinition, chanceLabel: string): HTMLElement {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = `wiki-loot-row rarity-${def.rarity}`;
  row.addEventListener('click', () => jumpTo('items', `item-${def.id}`));
  const sprite = document.createElement('div');
  sprite.className = 'wiki-loot-sprite';
  sprite.appendChild(buildItemSprite(def));
  row.appendChild(sprite);
  const text = document.createElement('div');
  text.className = 'wiki-loot-text';
  const name = document.createElement('div');
  name.className = 'wiki-loot-name';
  name.textContent = def.name;
  text.appendChild(name);
  const meta = document.createElement('div');
  meta.className = 'wiki-loot-meta';
  meta.textContent = chanceLabel;
  text.appendChild(meta);
  row.appendChild(text);
  return row;
}

function jumpTo(cat: CategoryId, entryId: string): void {
  setCategory(cat);
  setTimeout(() => {
    const btn = entryListEl?.querySelector<HTMLButtonElement>(`button[data-entry-id="${entryId}"]`);
    if (btn) {
      btn.click();
      btn.scrollIntoView({ block: 'nearest' });
    }
  }, 0);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
