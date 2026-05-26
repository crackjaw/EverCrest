import { describe, expect, it } from 'vitest';
import { buildItemTooltip } from '@/ui/helpers/itemTooltip';
import { EquipmentSlot, type ItemDefinition } from '@/data/types';

function baseItem(overrides: Partial<ItemDefinition> = {}): ItemDefinition {
  return {
    id: 'iron_sword',
    name: 'Iron Sword',
    lore: 'A simple iron blade.',
    slot: EquipmentSlot.PRIMARY,
    itemType: 'weapon',
    weaponType: '1h_slashing',
    stats: { str: 3 },
    hpBonus: 5,
    manaBonus: 0,
    acBonus: 0,
    damage: { min: 4, max: 10, delayMs: 3000 },
    classRestrictions: ['warrior'],
    levelRequirement: 5,
    weight: 4,
    rarity: 'uncommon',
    sellPrice: 25,
    noDrop: false,
    spriteKey: 'item_iron_sword',
    ...overrides,
  };
}

describe('buildItemTooltip', () => {
  it('renders the item name with rarity color', () => {
    const el = buildItemTooltip(baseItem({ rarity: 'rare' }));
    const name = el.querySelector('.item-tooltip-name') as HTMLElement;
    expect(name.textContent).toBe('Iron Sword');
    expect(name.style.color).toBe('rgb(95, 158, 229)');
  });

  it('shows damage line for weapons', () => {
    const el = buildItemTooltip(baseItem());
    const dmg = el.querySelector('.item-tooltip-damage') as HTMLElement;
    expect(dmg.textContent).toBe('Damage 4-10 (delay 3.0s)');
  });

  it('omits damage row for non-weapons', () => {
    const el = buildItemTooltip(baseItem({ itemType: 'armor', damage: undefined }));
    expect(el.querySelector('.item-tooltip-damage')).toBeNull();
  });

  it('formats stat block with HP / MP / AC bonuses', () => {
    const el = buildItemTooltip(
      baseItem({ stats: { str: 5, sta: 2 }, hpBonus: 20, manaBonus: 10, acBonus: 4 }),
    );
    const stats = el.querySelector('.item-tooltip-stats') as HTMLElement;
    expect(stats.textContent).toContain('STR +5');
    expect(stats.textContent).toContain('STA +2');
    expect(stats.textContent).toContain('HP +20');
    expect(stats.textContent).toContain('MP +10');
    expect(stats.textContent).toContain('AC +4');
  });

  it('shows class restrictions', () => {
    const el = buildItemTooltip(baseItem({ classRestrictions: ['warrior', 'druid'] }));
    const cls = el.querySelector('.item-tooltip-classes') as HTMLElement;
    expect(cls.textContent).toBe('Class: WAR DRU');
  });

  it('shows level requirement when > 1', () => {
    const el = buildItemTooltip(baseItem({ levelRequirement: 10 }));
    const text = el.textContent ?? '';
    expect(text).toContain('Required Level: 10');
  });

  it('omits level requirement when = 1', () => {
    const el = buildItemTooltip(baseItem({ levelRequirement: 1 }));
    const text = el.textContent ?? '';
    expect(text).not.toContain('Required Level');
  });

  it('shows NO DROP badge when noDrop is true', () => {
    const el = buildItemTooltip(baseItem({ noDrop: true }));
    expect(el.textContent).toContain('NO DROP');
  });

  it('shows bag slots in type line when bagSlots is set', () => {
    const el = buildItemTooltip(baseItem({ bagSlots: 8, itemType: 'consumable' }));
    const type = el.querySelector('.item-tooltip-type') as HTMLElement;
    expect(type.textContent).toContain('Bag (8 slots)');
  });

  it('includes lore text', () => {
    const el = buildItemTooltip(baseItem({ lore: 'Forged in ancient days.' }));
    const lore = el.querySelector('.item-tooltip-lore') as HTMLElement;
    expect(lore.textContent).toBe('Forged in ancient days.');
  });
});
