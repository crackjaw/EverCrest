import type {
  CharacterClassId,
  CharacterStat,
  ItemDefinition,
  Rarity,
} from '@/data/types';

const RARITY_COLOR: Record<Rarity, string> = {
  common: '#cccccc',
  uncommon: '#5fc25f',
  rare: '#5f9ee5',
  epic: '#b574d8',
  legendary: '#e0a83a',
};

const STAT_LABEL: Record<CharacterStat, string> = {
  str: 'STR',
  sta: 'STA',
  int: 'INT',
  wis: 'WIS',
  agi: 'AGI',
  dex: 'DEX',
  cha: 'CHA',
} as Record<CharacterStat, string>;

const CLASS_LABEL: Record<CharacterClassId, string> = {
  warrior: 'WAR',
  magician: 'MAG',
  druid: 'DRU',
};

/**
 * Build a rich tooltip element for an ItemDefinition.
 * Used by InventoryPanel + CharacterSheetPanel paperdoll for item inspection.
 * Pass `quantity` to render an "× N" stack count next to the name.
 */
export function buildItemTooltip(def: ItemDefinition, quantity = 1): HTMLElement {
  const root = document.createElement('div');
  root.className = 'item-tooltip';

  const name = document.createElement('div');
  name.className = 'item-tooltip-name';
  name.textContent = quantity > 1 ? `${def.name} × ${quantity}` : def.name;
  name.style.color = RARITY_COLOR[def.rarity];
  root.appendChild(name);

  const type = document.createElement('div');
  type.className = 'item-tooltip-type';
  const typeBits: string[] = [];
  if (def.itemType) typeBits.push(capitalize(def.itemType));
  if (def.weaponType) typeBits.push(capitalize(def.weaponType.replace(/_/g, ' ')));
  if (def.armorType) typeBits.push(capitalize(def.armorType));
  if (def.bagSlots) typeBits.push(`Bag (${def.bagSlots} slots)`);
  type.textContent = typeBits.join(' · ');
  if (typeBits.length > 0) root.appendChild(type);

  if (def.damage) {
    const dmg = document.createElement('div');
    dmg.className = 'item-tooltip-row item-tooltip-damage';
    dmg.textContent = `Damage ${def.damage.min}-${def.damage.max} (delay ${(def.damage.delayMs / 1000).toFixed(1)}s)`;
    root.appendChild(dmg);
  }

  const stats: string[] = [];
  for (const [stat, value] of Object.entries(def.stats ?? {})) {
    if (!value) continue;
    const label = STAT_LABEL[stat as CharacterStat] ?? stat.toUpperCase();
    stats.push(`${label} ${value >= 0 ? '+' : ''}${value}`);
  }
  if (def.hpBonus) stats.push(`HP ${def.hpBonus >= 0 ? '+' : ''}${def.hpBonus}`);
  if (def.manaBonus) stats.push(`MP ${def.manaBonus >= 0 ? '+' : ''}${def.manaBonus}`);
  if (def.acBonus) stats.push(`AC ${def.acBonus >= 0 ? '+' : ''}${def.acBonus}`);
  if (stats.length > 0) {
    const statsEl = document.createElement('div');
    statsEl.className = 'item-tooltip-row item-tooltip-stats';
    statsEl.textContent = stats.join('  ');
    root.appendChild(statsEl);
  }

  if (def.classRestrictions.length > 0) {
    const cls = document.createElement('div');
    cls.className = 'item-tooltip-row item-tooltip-classes';
    cls.textContent = `Class: ${def.classRestrictions.map((c) => CLASS_LABEL[c] ?? c).join(' ')}`;
    root.appendChild(cls);
  }

  if (def.levelRequirement > 1) {
    const lvl = document.createElement('div');
    lvl.className = 'item-tooltip-row';
    lvl.textContent = `Required Level: ${def.levelRequirement}`;
    root.appendChild(lvl);
  }

  const footer = document.createElement('div');
  footer.className = 'item-tooltip-row item-tooltip-footer';
  const footerBits: string[] = [];
  if (def.weight > 0) footerBits.push(`Wt ${def.weight}`);
  if (def.sellPrice > 0) footerBits.push(`Value ${def.sellPrice}cp`);
  if (def.noDrop) footerBits.push('NO DROP');
  footer.textContent = footerBits.join('  ');
  if (footerBits.length > 0) root.appendChild(footer);

  if (def.lore && def.lore.trim().length > 0) {
    const lore = document.createElement('div');
    lore.className = 'item-tooltip-lore';
    lore.textContent = def.lore;
    root.appendChild(lore);
  }

  return root;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
