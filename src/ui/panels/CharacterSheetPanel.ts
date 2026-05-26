import { GameEvent } from '@/core/GameEvents';
import {
  CharacterStat,
  EquipmentSlot,
  PanelId,
  type CharacterState,
  type InventoryState,
  type ItemDefinition,
  fullTitledName,
} from '@/data/types';
import { Panel, type PanelDeps } from './Panel';
import type { TooltipManager } from '../TooltipManager';
import { buildItemTooltip } from '../helpers/itemTooltip';
import { buildItemSprite } from '../helpers/itemSprite';

export interface CharacterSheetPanelDeps extends PanelDeps {
  getCharacter: () => CharacterState;
  getInventory: () => InventoryState;
  getMaxHP: () => number;
  getMaxMP: () => number;
  getAC: () => number;
  getATK: () => number;
  allocateStatPoints: (alloc: Partial<Record<CharacterStat, number>>) => void;
  getAscensionCount?: () => number;
  getItemDefinition?: (id: string) => ItemDefinition | undefined;
  tooltipManager?: TooltipManager;
  unequip?: (slot: EquipmentSlot) => void;
}

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  [EquipmentSlot.PRIMARY]: 'Pri',
  [EquipmentSlot.SECONDARY]: 'Sec',
  [EquipmentSlot.RANGE]: 'Rng',
  [EquipmentSlot.HEAD]: 'Head',
  [EquipmentSlot.FACE]: 'Face',
  [EquipmentSlot.NECK]: 'Neck',
  [EquipmentSlot.SHOULDERS]: 'Shld',
  [EquipmentSlot.ARMS]: 'Arms',
  [EquipmentSlot.BACK]: 'Back',
  [EquipmentSlot.WRIST_L]: 'WrstL',
  [EquipmentSlot.WRIST_R]: 'WrstR',
  [EquipmentSlot.HANDS]: 'Hand',
  [EquipmentSlot.CHEST]: 'Chest',
  [EquipmentSlot.WAIST]: 'Waist',
  [EquipmentSlot.LEGS]: 'Legs',
  [EquipmentSlot.FEET]: 'Feet',
  [EquipmentSlot.EAR_L]: 'EarL',
  [EquipmentSlot.EAR_R]: 'EarR',
  [EquipmentSlot.RING_L]: 'RingL',
  [EquipmentSlot.RING_R]: 'RingR',
  [EquipmentSlot.CHARM]: 'Charm',
};

export class CharacterSheetPanel extends Panel {
  private pending: Partial<Record<CharacterStat, number>> = {};

  constructor(private readonly charDeps: CharacterSheetPanelDeps) {
    super(PanelId.CHARACTER_SHEET, charDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body character-sheet-body';
    this.body = body;
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.STAT_CHANGED, () => this.safeRender());
    this.subscribe(GameEvent.LEVEL_UP, () => this.safeRender());
    this.subscribe(GameEvent.ITEM_LOOTED, () => this.safeRender());
  }

  render(): void {
    const c = this.charDeps.getCharacter();
    this.body.textContent = '';

    const header = document.createElement('div');
    header.className = 'cs-header';
    const ascensions = this.charDeps.getAscensionCount?.() ?? 0;
    const titledName = fullTitledName(c.name, ascensions);
    header.textContent = `${titledName} — ${c.classId} — Level ${c.level}`;
    this.body.appendChild(header);

    const paperdoll = document.createElement('div');
    paperdoll.className = 'cs-paperdoll';
    const inv = this.charDeps.getInventory();
    for (const slot of Object.values(EquipmentSlot)) {
      const slotEl = document.createElement('div');
      slotEl.className = 'cs-slot';
      slotEl.dataset.slot = slot;
      slotEl.setAttribute('data-testid', `cs-slot-${slot}`);
      const equipped = inv.equipment[slot];
      if (equipped) {
        slotEl.classList.add('cs-slot-filled');
        const def = this.charDeps.getItemDefinition?.(equipped.definitionId);
        if (def) {
          slotEl.appendChild(buildItemSprite(def));
          if (this.charDeps.tooltipManager) {
            this.charDeps.tooltipManager.attach(slotEl, () => buildItemTooltip(def));
          }
        } else {
          slotEl.textContent = equipped.definitionId.slice(0, 4);
        }
        // Right-click or double-click → unequip
        if (this.charDeps.unequip) {
          const unequipHandler = (e: Event): void => {
            e.preventDefault();
            e.stopPropagation();
            this.charDeps.unequip!(slot);
            this.safeRender();
          };
          slotEl.addEventListener('contextmenu', unequipHandler);
          slotEl.addEventListener('dblclick', unequipHandler);
        }
      } else {
        // Empty slot shows the slot label so the player knows what fits here
        slotEl.textContent = SLOT_LABELS[slot];
      }
      paperdoll.appendChild(slotEl);
    }
    this.body.appendChild(paperdoll);

    const stats = document.createElement('div');
    stats.className = 'cs-stats';
    for (const stat of Object.values(CharacterStat)) {
      const row = document.createElement('div');
      row.className = 'cs-stat-row';
      const pendingAmt = this.pending[stat] ?? 0;
      const displayValue = c.baseStats[stat] + pendingAmt;
      row.textContent = `${stat.toUpperCase()}: ${displayValue}`;
      if (pendingAmt > 0) {
        row.classList.add('cs-stat-pending');
        row.textContent += ` (+${pendingAmt})`;
      }

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'cs-stat-plus';
      plusBtn.textContent = '+';
      plusBtn.setAttribute('data-testid', `cs-stat-plus-${stat}`);
      plusBtn.disabled = this.remainingPoints(c) <= 0;
      plusBtn.addEventListener('click', () => this.incrementStat(stat));
      row.appendChild(plusBtn);
      stats.appendChild(row);
    }
    this.body.appendChild(stats);

    const derived = document.createElement('div');
    derived.className = 'cs-derived';
    derived.textContent = `HP ${c.currentHP}/${this.charDeps.getMaxHP()}  MP ${c.currentMP}/${this.charDeps.getMaxMP()}  AC ${this.charDeps.getAC()}  ATK ${this.charDeps.getATK()}`;
    this.body.appendChild(derived);

    if (c.unallocatedStatPoints > 0) {
      const allocSection = document.createElement('div');
      allocSection.className = 'cs-allocation';

      const remaining = this.remainingPoints(c);
      const label = document.createElement('div');
      label.textContent = `Unallocated: ${remaining} / ${c.unallocatedStatPoints}`;
      allocSection.appendChild(label);

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.textContent = 'Confirm';
      confirmBtn.setAttribute('data-testid', 'cs-allocation-confirm');
      confirmBtn.disabled = Object.keys(this.pending).length === 0;
      confirmBtn.addEventListener('click', () => this.commit());
      allocSection.appendChild(confirmBtn);

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.textContent = 'Reset';
      resetBtn.setAttribute('data-testid', 'cs-allocation-reset');
      resetBtn.addEventListener('click', () => this.resetPending());
      allocSection.appendChild(resetBtn);

      this.body.appendChild(allocSection);
    }
  }

  private incrementStat(stat: CharacterStat): void {
    const c = this.charDeps.getCharacter();
    if (this.remainingPoints(c) <= 0) return;
    this.pending[stat] = (this.pending[stat] ?? 0) + 1;
    this.safeRender();
  }

  private remainingPoints(c: CharacterState): number {
    const used = Object.values(this.pending).reduce<number>((sum, n) => sum + (n ?? 0), 0);
    return c.unallocatedStatPoints - used;
  }

  private commit(): void {
    if (Object.keys(this.pending).length === 0) return;
    this.charDeps.allocateStatPoints({ ...this.pending });
    this.pending = {};
    this.safeRender();
  }

  private resetPending(): void {
    this.pending = {};
    this.safeRender();
  }
}
