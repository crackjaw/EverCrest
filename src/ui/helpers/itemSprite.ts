import type {
  ArmorType,
  EquipmentSlot,
  ItemDefinition,
  Rarity,
  WeaponType,
} from '@/data/types';

const RARITY_TINT: Record<Rarity, string> = {
  common: '#bcbcbc',
  uncommon: '#5fc25f',
  rare: '#5f9ee5',
  epic: '#b574d8',
  legendary: '#e0a83a',
};

const ARMOR_TINT: Record<ArmorType, string> = {
  cloth: '#7a5a3a',
  leather: '#a87a4a',
  chain: '#b8b8c8',
  plate: '#c8c8d8',
};

/**
 * Build an inline SVG sprite for an item, sized to fill its parent square.
 * The icon shape is chosen by itemType / weaponType / armorType / slot;
 * the accent color comes from rarity (and material for armor).
 */
export function buildItemSprite(def: ItemDefinition): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('class', 'item-sprite');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const accent = RARITY_TINT[def.rarity];
  const material = def.armorType ? ARMOR_TINT[def.armorType] : '#888';

  svg.innerHTML = drawSvgBody(def, accent, material);
  return svg;
}

function drawSvgBody(def: ItemDefinition, accent: string, material: string): string {
  // Per-id overrides for vendor trash and other distinctive drops
  const override = TRASH_SPRITES[def.id];
  if (override) return override(accent);

  if (def.bagSlots) return bag(accent);
  if (def.itemType === 'consumable') return potion(accent);
  if (def.itemType === 'quest') return scroll(accent);
  if (def.itemType === 'weapon' && def.weaponType) {
    return weapon(def.weaponType, accent);
  }
  if (def.itemType === 'armor') {
    return armor(def.slot as EquipmentSlot, material, accent);
  }
  if (def.itemType === 'accessory') {
    return accessory(def.slot as EquipmentSlot, accent);
  }
  return blob(accent);
}

// Color-coded potion helper used by multiple item IDs
function colorPotion(fillColor: string, glowColor: string): string {
  return `
    <rect x="13" y="5" width="6" height="4" fill="#3a2a14"/>
    <path d="M 11 9 L 21 9 L 23 14 L 23 26 Q 23 28 21 28 L 11 28 Q 9 28 9 26 L 9 14 Z" fill="${fillColor}" opacity="0.92"/>
    <path d="M 11 9 L 21 9 L 23 14 L 23 26 Q 23 28 21 28 L 11 28 Q 9 28 9 26 L 9 14 Z" stroke="#1a1a1a" stroke-width="0.6" fill="none"/>
    <ellipse cx="13" cy="18" rx="1.5" ry="3" fill="#fff" opacity="0.45"/>
    <circle cx="16" cy="22" r="3" fill="${glowColor}" opacity="0.6"/>
  `;
}

// Per-item sprite overrides for vendor trash and signature drops.
const TRASH_SPRITES: Record<string, (accent: string) => string> = {
  // ─── Consumables ───
  minor_healing_potion: () => colorPotion('#cc3a3a', '#ff8888'),
  greater_healing_potion: () => colorPotion('#7a1a1a', '#cc4444'),
  lesser_mana_potion: () => colorPotion('#3a5acc', '#88aaff'),
  spider_antivenom: () => colorPotion('#3aaa5a', '#88dd88'),
  trail_bread: () => `
    <ellipse cx="16" cy="18" rx="11" ry="7" fill="#c89858"/>
    <ellipse cx="16" cy="18" rx="11" ry="7" stroke="#7a5a2a" stroke-width="0.8" fill="none"/>
    <path d="M 8 14 Q 12 12 16 14 Q 20 12 24 14" stroke="#a87838" stroke-width="0.6" fill="none"/>
    <circle cx="11" cy="16" r="0.8" fill="#7a5a2a"/>
    <circle cx="17" cy="17" r="0.6" fill="#7a5a2a"/>
    <circle cx="21" cy="18" r="0.8" fill="#7a5a2a"/>
  `,

  // ─── Class-specific weapons / focuses ───
  apprentice_wand: (accent) => `
    <rect x="15" y="10" width="2" height="18" fill="#6a4a14"/>
    <circle cx="16" cy="9" r="4" fill="${accent}" opacity="0.5"/>
    <polygon points="16,4 13,9 16,11 19,9" fill="${accent}"/>
    <circle cx="16" cy="9" r="1.5" fill="#fff"/>
  `,
  carved_oak_staff: (accent) => `
    <rect x="15" y="6" width="2" height="22" fill="#5a3a14"/>
    <path d="M 13 6 Q 9 8 11 12 Q 15 10 17 7 Z" fill="#4a7a32"/>
    <path d="M 17 8 Q 21 6 23 10 Q 20 13 16 11 Z" fill="#66aa44"/>
    <circle cx="16" cy="5" r="3" fill="${accent}" opacity="0.6"/>
    <circle cx="16" cy="5" r="1.5" fill="#fff"/>
  `,
  iron_warhammer: () => `
    <rect x="15" y="14" width="2" height="14" fill="#5a3a14"/>
    <rect x="9" y="8" width="14" height="8" fill="#5a5a5a"/>
    <rect x="9" y="8" width="14" height="8" stroke="#888" stroke-width="0.6" fill="none"/>
    <rect x="9" y="10" width="2" height="4" fill="#888"/>
    <rect x="21" y="10" width="2" height="4" fill="#888"/>
    <rect x="14" y="9" width="4" height="2" fill="#888"/>
  `,
  hunter_shortbow: () => `
    <path d="M 12 6 Q 22 16 12 26" stroke="#8a5a2a" stroke-width="2.5" fill="none"/>
    <line x1="12" y1="6" x2="12" y2="26" stroke="#eee" stroke-width="0.8"/>
    <line x1="8" y1="16" x2="22" y2="16" stroke="#7a7a7a" stroke-width="1.2"/>
    <polygon points="22,16 20,14 20,18" fill="#cc8844"/>
    <line x1="6" y1="16" x2="8" y2="16" stroke="#7a5a3a" stroke-width="1.5"/>
  `,

  // ─── Accessories with distinctive look ───
  copper_band: () => `
    <circle cx="16" cy="18" r="6" stroke="#b87333" stroke-width="2.5" fill="none"/>
    <circle cx="16" cy="18" r="6" stroke="#7a4515" stroke-width="0.5" fill="none"/>
  `,
  beetle_eye_pendant: () => `
    <path d="M 8 8 Q 16 14 24 8" stroke="#d4a017" stroke-width="1" fill="none"/>
    <circle cx="16" cy="20" r="5" fill="#3a1410"/>
    <circle cx="16" cy="20" r="4" fill="#a83824"/>
    <circle cx="16" cy="20" r="2.5" fill="#e84830"/>
    <circle cx="15" cy="19" r="1" fill="#000"/>
  `,
  giant_tooth_charm: () => `
    <line x1="8" y1="8" x2="24" y2="8" stroke="#5a3a14" stroke-width="0.8"/>
    <circle cx="11" cy="11" r="2" fill="#d4a017"/>
    <circle cx="21" cy="11" r="2" fill="#d4a017"/>
    <path d="M 16 10 L 14 22 Q 14 26 16 26 Q 18 26 18 22 Z" fill="#e0d4a0"/>
    <path d="M 16 10 L 14 22 Q 14 26 16 26 Q 18 26 18 22 Z" stroke="#a89870" stroke-width="0.4" fill="none"/>
  `,
  fire_beetle_eye: () => `
    <circle cx="16" cy="16" r="11" fill="#3a1410"/>
    <circle cx="16" cy="16" r="9" fill="#a83824"/>
    <circle cx="16" cy="16" r="6" fill="#e84830"/>
    <circle cx="14" cy="14" r="2.5" fill="#000"/>
    <circle cx="14" cy="14" r="1" fill="#ffeb99"/>
    <path d="M 8 22 Q 10 26 16 26 Q 22 26 24 22" stroke="#5a1a10" stroke-width="0.8" fill="none"/>
  `,
  gnoll_fang: () => `
    <path d="M 16 5 L 13 24 Q 13 28 16 28 Q 19 28 19 24 Z" fill="#f0e4c8"/>
    <path d="M 16 5 L 13 24 Q 13 28 16 28 Q 19 28 19 24 Z" stroke="#a8967a" stroke-width="0.6" fill="none"/>
    <path d="M 14 22 Q 16 24 18 22" stroke="#7a6850" stroke-width="0.6" fill="none"/>
  `,
  chipped_femur: () => `
    <circle cx="9" cy="9" r="4" fill="#ede4ca"/>
    <circle cx="23" cy="23" r="4" fill="#ede4ca"/>
    <rect x="10" y="13" width="13" height="6" fill="#ede4ca" transform="rotate(-45 16 16)"/>
    <path d="M 11 7 L 13 9 L 11 11 Z" fill="#a8967a"/>
  `,
  bear_claw: () => `
    <path d="M 12 6 Q 8 16 14 26 Q 18 22 16 14 Q 16 10 12 6 Z" fill="#1a1a1a"/>
    <path d="M 12 6 Q 8 16 14 26 Q 18 22 16 14 Q 16 10 12 6 Z" stroke="#4a3220" stroke-width="0.6" fill="none"/>
    <rect x="14" y="22" width="6" height="6" fill="#7a5a3a"/>
    <rect x="14" y="22" width="6" height="6" stroke="#3a2a14" stroke-width="0.5" fill="none"/>
  `,
  wolf_pelt: () => `
    <path d="M 6 10 Q 6 6 12 6 L 24 8 Q 26 14 24 20 Q 26 24 22 26 L 10 26 Q 6 24 6 20 Z" fill="#d8d8e8"/>
    <path d="M 6 10 Q 6 6 12 6 L 24 8 Q 26 14 24 20 Q 26 24 22 26 L 10 26 Q 6 24 6 20 Z" stroke="#7a7a8a" stroke-width="0.6" fill="none"/>
    <circle cx="11" cy="13" r="0.8" fill="#7a7a8a"/>
    <circle cx="17" cy="11" r="0.8" fill="#7a7a8a"/>
    <circle cx="22" cy="14" r="0.8" fill="#7a7a8a"/>
    <circle cx="13" cy="20" r="0.8" fill="#7a7a8a"/>
    <circle cx="19" cy="22" r="0.8" fill="#7a7a8a"/>
  `,
  shadow_pelt: () => `
    <path d="M 6 10 Q 6 6 12 6 L 24 8 Q 26 14 24 20 Q 26 24 22 26 L 10 26 Q 6 24 6 20 Z" fill="#1f1a2a"/>
    <path d="M 6 10 Q 6 6 12 6 L 24 8 Q 26 14 24 20 Q 26 24 22 26 L 10 26 Q 6 24 6 20 Z" stroke="#4a3a6a" stroke-width="0.6" fill="none"/>
    <circle cx="11" cy="13" r="0.8" fill="#5a4a7a"/>
    <circle cx="17" cy="11" r="0.8" fill="#5a4a7a"/>
    <circle cx="22" cy="14" r="0.8" fill="#5a4a7a"/>
  `,
  goblin_ear: () => `
    <path d="M 18 6 L 24 14 L 22 24 L 14 22 L 10 18 L 12 10 Z" fill="#5a8a7a"/>
    <path d="M 18 6 L 24 14 L 22 24 L 14 22 L 10 18 L 12 10 Z" stroke="#2a4a3a" stroke-width="0.6" fill="none"/>
    <path d="M 17 12 Q 19 16 17 22" stroke="#2a4a3a" stroke-width="0.6" fill="none"/>
    <circle cx="14" cy="18" r="0.8" fill="#a83a3a"/>
  `,
  bandit_purse: () => `
    <path d="M 8 12 L 24 12 L 26 26 L 6 26 Z" fill="#5a3a14"/>
    <path d="M 8 12 L 24 12 L 26 26 L 6 26 Z" stroke="#2a1a04" stroke-width="0.7" fill="none"/>
    <path d="M 10 12 Q 16 6 22 12" stroke="#2a1a04" stroke-width="1.2" fill="none"/>
    <circle cx="13" cy="18" r="2.5" fill="#e0a83a"/>
    <circle cx="19" cy="20" r="2.5" fill="#bcbcbc"/>
    <circle cx="13" cy="18" r="2.5" stroke="#3a2a14" stroke-width="0.4" fill="none"/>
    <circle cx="19" cy="20" r="2.5" stroke="#3a2a14" stroke-width="0.4" fill="none"/>
  `,
  giant_molar: () => `
    <path d="M 8 8 L 24 8 L 22 16 Q 22 22 18 22 L 14 22 Q 10 22 10 16 Z" fill="#e0d4a0"/>
    <path d="M 8 8 L 24 8 L 22 16 Q 22 22 18 22 L 14 22 Q 10 22 10 16 Z" stroke="#a89870" stroke-width="0.6" fill="none"/>
    <path d="M 12 22 L 11 28 M 16 22 L 16 28 M 20 22 L 21 28" stroke="#7a6850" stroke-width="1.5"/>
    <path d="M 14 10 L 14 13 M 18 10 L 18 13" stroke="#7a6850" stroke-width="0.4"/>
  `,
  tarnished_crest: () => `
    <path d="M 16 5 L 26 9 L 25 22 Q 20 27 16 28 Q 12 27 7 22 L 6 9 Z" fill="#5a5a6a"/>
    <path d="M 16 5 L 26 9 L 25 22 Q 20 27 16 28 Q 12 27 7 22 L 6 9 Z" stroke="#a89870" stroke-width="0.7" fill="none"/>
    <path d="M 10 11 L 22 25" stroke="#3a2a14" stroke-width="1.5" opacity="0.6"/>
    <path d="M 22 11 L 10 25" stroke="#3a2a14" stroke-width="1.5" opacity="0.6"/>
    <circle cx="16" cy="16" r="3" fill="#a83232"/>
    <circle cx="16" cy="16" r="3" stroke="#3a2a14" stroke-width="0.5" fill="none"/>
  `,
  vial_of_bone_dust: (accent) => `
    <rect x="13" y="5" width="6" height="4" fill="#3a2a14"/>
    <path d="M 11 9 L 21 9 L 23 14 L 23 26 Q 23 28 21 28 L 11 28 Q 9 28 9 26 L 9 14 Z" fill="#1a1a1a" opacity="0.25"/>
    <path d="M 11 9 L 21 9 L 23 14 L 23 26 Q 23 28 21 28 L 11 28 Q 9 28 9 26 L 9 14 Z" stroke="${accent}" stroke-width="0.6" fill="none"/>
    <path d="M 10 19 Q 14 21 18 19 Q 22 17 22 23 L 22 26 Q 22 27 21 27 L 11 27 Q 10 27 10 26 Z" fill="#e8e0c8"/>
    <circle cx="13" cy="22" r="0.8" fill="#a89870"/>
    <circle cx="17" cy="24" r="0.6" fill="#a89870"/>
    <circle cx="20" cy="21" r="0.8" fill="#a89870"/>
  `,
};

// ─────────────────────────── Weapons ───────────────────────────

function weapon(weaponType: WeaponType, accent: string): string {
  switch (weaponType) {
    case '1h_slashing':
      return sword(accent, 1);
    case '2h_slashing':
      return sword(accent, 2);
    case '1h_blunt':
      return mace(accent, 1);
    case '2h_blunt':
      return mace(accent, 2);
    case '1h_piercing':
      return dagger(accent);
    case 'bow':
      return bow(accent);
    case 'thrown':
      return throwingAxe(accent);
    case 'shield':
      return shield(accent);
    default:
      return blob(accent);
  }
}

function sword(accent: string, hand: 1 | 2): string {
  const bladeY = hand === 2 ? 4 : 7;
  return `
    <line x1="16" y1="${bladeY}" x2="16" y2="22" stroke="#c8c8d0" stroke-width="3"/>
    <line x1="16" y1="${bladeY}" x2="16" y2="22" stroke="#888" stroke-width="1"/>
    <rect x="11" y="22" width="10" height="2" fill="${accent}"/>
    <rect x="15" y="23" width="2" height="4" fill="#5a3a14"/>
    <circle cx="16" cy="28" r="1.5" fill="${accent}"/>
  `;
}

function mace(accent: string, hand: 1 | 2): string {
  const headY = hand === 2 ? 5 : 8;
  return `
    <rect x="15" y="${headY + 4}" width="2" height="${22 - headY - 4}" fill="#5a3a14"/>
    <circle cx="16" cy="${headY + 3}" r="5" fill="#a8a8b0"/>
    <circle cx="16" cy="${headY + 3}" r="5" fill="none" stroke="${accent}" stroke-width="1"/>
    <circle cx="13" cy="${headY + 1}" r="1.2" fill="#5a5a60"/>
    <circle cx="19" cy="${headY + 1}" r="1.2" fill="#5a5a60"/>
    <circle cx="13" cy="${headY + 5}" r="1.2" fill="#5a5a60"/>
    <circle cx="19" cy="${headY + 5}" r="1.2" fill="#5a5a60"/>
  `;
}

function dagger(accent: string): string {
  return `
    <polygon points="16,8 14,18 18,18" fill="#c8c8d0"/>
    <rect x="11" y="18" width="10" height="2" fill="${accent}"/>
    <rect x="15" y="20" width="2" height="4" fill="#5a3a14"/>
  `;
}

function bow(accent: string): string {
  return `
    <path d="M 10 6 Q 22 16 10 26" stroke="${accent}" stroke-width="2" fill="none"/>
    <line x1="10" y1="6" x2="10" y2="26" stroke="#ddd" stroke-width="0.8"/>
    <line x1="6" y1="16" x2="24" y2="16" stroke="#8a8a8a" stroke-width="1"/>
    <polygon points="24,16 22,14 22,18" fill="${accent}"/>
  `;
}

function throwingAxe(accent: string): string {
  return `
    <rect x="15" y="6" width="2" height="22" fill="#5a3a14"/>
    <polygon points="14,8 6,12 14,18" fill="${accent}"/>
    <polygon points="18,8 26,12 18,18" fill="${accent}"/>
  `;
}

function shield(accent: string): string {
  return `
    <path d="M 16 5 L 26 9 L 26 18 Q 26 25 16 28 Q 6 25 6 18 L 6 9 Z" fill="${accent}"/>
    <path d="M 16 5 L 26 9 L 26 18 Q 26 25 16 28 Q 6 25 6 18 L 6 9 Z" stroke="#d4a017" stroke-width="1" fill="none"/>
    <line x1="16" y1="9" x2="16" y2="25" stroke="#d4a017" stroke-width="0.8"/>
  `;
}

// ─────────────────────────── Armor ───────────────────────────

function armor(slot: EquipmentSlot, material: string, accent: string): string {
  switch (slot) {
    case 'head':
      return helmet(material, accent);
    case 'face':
      return mask(material);
    case 'shoulders':
      return pauldrons(material, accent);
    case 'arms':
      return bracers(material);
    case 'back':
      return cloak(accent);
    case 'wrist_l':
    case 'wrist_r':
      return wristband(material);
    case 'hands':
      return gauntlets(material);
    case 'chest':
      return cuirass(material, accent);
    case 'waist':
      return belt(material, accent);
    case 'legs':
      return leggings(material);
    case 'feet':
      return boots(material);
    default:
      return blob(accent);
  }
}

function helmet(material: string, accent: string): string {
  return `
    <path d="M 8 18 Q 8 8 16 8 Q 24 8 24 18 L 24 22 L 8 22 Z" fill="${material}"/>
    <rect x="14" y="14" width="4" height="4" fill="#222"/>
    <path d="M 13 8 Q 16 4 19 8" stroke="${accent}" stroke-width="2" fill="none"/>
  `;
}

function mask(material: string): string {
  return `
    <ellipse cx="16" cy="16" rx="10" ry="8" fill="${material}"/>
    <rect x="11" y="14" width="4" height="2" fill="#222"/>
    <rect x="17" y="14" width="4" height="2" fill="#222"/>
  `;
}

function pauldrons(material: string, accent: string): string {
  return `
    <ellipse cx="10" cy="16" rx="6" ry="8" fill="${material}"/>
    <ellipse cx="22" cy="16" rx="6" ry="8" fill="${material}"/>
    <circle cx="10" cy="16" r="2" fill="${accent}"/>
    <circle cx="22" cy="16" r="2" fill="${accent}"/>
  `;
}

function bracers(material: string): string {
  return `
    <rect x="6" y="10" width="8" height="12" rx="2" fill="${material}"/>
    <rect x="18" y="10" width="8" height="12" rx="2" fill="${material}"/>
    <line x1="6" y1="14" x2="14" y2="14" stroke="#3a2a14" stroke-width="1"/>
    <line x1="18" y1="14" x2="26" y2="14" stroke="#3a2a14" stroke-width="1"/>
  `;
}

function cloak(accent: string): string {
  return `
    <path d="M 16 5 L 26 12 L 24 28 L 16 24 L 8 28 L 6 12 Z" fill="${accent}"/>
    <path d="M 16 5 L 16 24" stroke="#000" stroke-width="0.5" opacity="0.4"/>
    <circle cx="16" cy="7" r="2" fill="#d4a017"/>
  `;
}

function wristband(material: string): string {
  return `
    <rect x="8" y="12" width="16" height="8" rx="3" fill="${material}"/>
    <rect x="8" y="14" width="16" height="1" fill="#3a2a14"/>
    <rect x="8" y="18" width="16" height="1" fill="#3a2a14"/>
  `;
}

function gauntlets(material: string): string {
  return `
    <rect x="6" y="14" width="8" height="10" fill="${material}"/>
    <rect x="6" y="11" width="2" height="4" fill="${material}"/>
    <rect x="9" y="10" width="2" height="5" fill="${material}"/>
    <rect x="12" y="11" width="2" height="4" fill="${material}"/>
    <rect x="18" y="14" width="8" height="10" fill="${material}"/>
    <rect x="18" y="11" width="2" height="4" fill="${material}"/>
    <rect x="21" y="10" width="2" height="5" fill="${material}"/>
    <rect x="24" y="11" width="2" height="4" fill="${material}"/>
  `;
}

function cuirass(material: string, accent: string): string {
  return `
    <path d="M 8 8 L 24 8 L 22 24 L 16 26 L 10 24 Z" fill="${material}"/>
    <line x1="16" y1="8" x2="16" y2="26" stroke="#222" stroke-width="0.7"/>
    <circle cx="16" cy="14" r="2" fill="${accent}"/>
  `;
}

function belt(material: string, accent: string): string {
  return `
    <rect x="4" y="14" width="24" height="6" fill="${material}"/>
    <rect x="13" y="13" width="6" height="8" fill="${accent}"/>
    <rect x="14" y="15" width="4" height="4" fill="#3a2a14"/>
  `;
}

function leggings(material: string): string {
  return `
    <rect x="9" y="6" width="6" height="22" fill="${material}"/>
    <rect x="17" y="6" width="6" height="22" fill="${material}"/>
    <rect x="9" y="6" width="14" height="3" fill="#3a2a14"/>
  `;
}

function boots(material: string): string {
  return `
    <path d="M 6 22 L 6 14 L 10 14 L 10 22 L 14 22 L 14 26 L 4 26 Z" fill="${material}"/>
    <path d="M 18 22 L 18 14 L 22 14 L 22 22 L 26 22 L 26 26 L 16 26 Z" fill="${material}"/>
  `;
}

// ─────────────────────────── Accessories ───────────────────────────

function accessory(slot: EquipmentSlot, accent: string): string {
  switch (slot) {
    case 'neck':
      return necklace(accent);
    case 'ear_l':
    case 'ear_r':
      return earring(accent);
    case 'ring_l':
    case 'ring_r':
      return ring(accent);
    case 'charm':
      return charm(accent);
    default:
      return ring(accent);
  }
}

function necklace(accent: string): string {
  return `
    <path d="M 6 10 Q 16 22 26 10" stroke="#d4a017" stroke-width="1.2" fill="none"/>
    <circle cx="16" cy="22" r="4" fill="${accent}"/>
    <circle cx="16" cy="22" r="4" stroke="#d4a017" stroke-width="1" fill="none"/>
  `;
}

function earring(accent: string): string {
  return `
    <circle cx="16" cy="12" r="3" stroke="#d4a017" stroke-width="1.5" fill="none"/>
    <polygon points="16,16 13,22 19,22" fill="${accent}"/>
  `;
}

function ring(accent: string): string {
  return `
    <circle cx="16" cy="18" r="6" stroke="#d4a017" stroke-width="2" fill="none"/>
    <polygon points="16,4 13,10 19,10" fill="${accent}"/>
    <circle cx="16" cy="10" r="1.5" fill="${accent}"/>
  `;
}

function charm(accent: string): string {
  return `
    <circle cx="16" cy="16" r="9" fill="${accent}" opacity="0.45"/>
    <circle cx="16" cy="16" r="5" fill="${accent}"/>
    <circle cx="16" cy="16" r="2" fill="#fff"/>
  `;
}

// ─────────────────────────── Misc ───────────────────────────

function potion(accent: string): string {
  return `
    <rect x="13" y="6" width="6" height="4" fill="#5a3a14"/>
    <path d="M 11 10 L 21 10 L 23 14 L 23 26 Q 23 28 21 28 L 11 28 Q 9 28 9 26 L 9 14 Z" fill="${accent}" opacity="0.85"/>
    <ellipse cx="13" cy="18" rx="1.5" ry="3" fill="#fff" opacity="0.4"/>
  `;
}

function scroll(accent: string): string {
  return `
    <rect x="8" y="8" width="16" height="18" fill="#e8d4a0"/>
    <line x1="11" y1="13" x2="21" y2="13" stroke="#5a3a14" stroke-width="0.6"/>
    <line x1="11" y1="16" x2="21" y2="16" stroke="#5a3a14" stroke-width="0.6"/>
    <line x1="11" y1="19" x2="18" y2="19" stroke="#5a3a14" stroke-width="0.6"/>
    <rect x="6" y="6" width="20" height="3" fill="${accent}"/>
    <rect x="6" y="25" width="20" height="3" fill="${accent}"/>
  `;
}

function bag(accent: string): string {
  return `
    <path d="M 7 12 L 25 12 L 27 28 L 5 28 Z" fill="${accent}" opacity="0.85"/>
    <path d="M 7 12 L 25 12 L 27 28 L 5 28 Z" fill="none" stroke="#3a2a14" stroke-width="1"/>
    <path d="M 11 12 Q 11 6 16 6 Q 21 6 21 12" stroke="#3a2a14" stroke-width="1.5" fill="none"/>
    <rect x="14" y="18" width="4" height="4" fill="#3a2a14"/>
  `;
}

function blob(accent: string): string {
  return `<circle cx="16" cy="16" r="9" fill="${accent}"/>`;
}
