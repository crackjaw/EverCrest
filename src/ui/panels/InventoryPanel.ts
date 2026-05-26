import { GameEvent } from '@/core/GameEvents';
import {
  CONTAINER_COUNT,
  EquipmentSlot,
  PanelId,
  type InventoryState,
  type ItemDefinition,
  type ItemInstance,
  type Result,
  type UILayoutState,
} from '@/data/types';
import type { ItemLocation } from '@/systems/inventory/ItemLocation';
import { Panel, type PanelDeps } from './Panel';
import type { TooltipManager } from '../TooltipManager';
import { buildItemTooltip } from '../helpers/itemTooltip';
import { buildItemSprite } from '../helpers/itemSprite';

export interface InventoryPanelDeps extends PanelDeps {
  getInventory: () => InventoryState;
  getItemDefinition: (id: string) => ItemDefinition | undefined;
  getUILayout: () => UILayoutState;
  setSelectedContainer: (idx: number | null) => void;
  tooltipManager: TooltipManager;
  equip: (from: ItemLocation, targetSlot: EquipmentSlot) => Result;
}

const DRAG_MIME = 'application/x-evercrest-item';

export class InventoryPanel extends Panel {
  private containerGrid!: HTMLElement;
  private subSlotGrid!: HTMLElement;
  private copperLabel!: HTMLElement;

  constructor(private readonly invDeps: InventoryPanelDeps) {
    super(PanelId.INVENTORY, invDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body inventory-body';
    this.body = body;

    this.copperLabel = document.createElement('div');
    this.copperLabel.className = 'inv-copper';
    body.appendChild(this.copperLabel);

    const containerLabel = document.createElement('div');
    containerLabel.className = 'inv-section-label';
    containerLabel.textContent = 'Containers';
    body.appendChild(containerLabel);

    this.containerGrid = document.createElement('div');
    this.containerGrid.className = 'inv-container-grid';
    this.containerGrid.setAttribute('data-testid', 'inv-container-grid');
    body.appendChild(this.containerGrid);

    const subLabel = document.createElement('div');
    subLabel.className = 'inv-section-label';
    subLabel.textContent = 'Bag Contents';
    body.appendChild(subLabel);

    this.subSlotGrid = document.createElement('div');
    this.subSlotGrid.className = 'inv-sub-grid';
    this.subSlotGrid.setAttribute('data-testid', 'inv-sub-grid');
    body.appendChild(this.subSlotGrid);
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.ITEM_LOOTED, () => this.safeRender());
    this.subscribe(GameEvent.STAT_CHANGED, () => this.safeRender());
  }

  render(): void {
    const inv = this.invDeps.getInventory();
    this.copperLabel.textContent = `Copper: ${inv.copper.toLocaleString()}`;

    this.containerGrid.textContent = '';
    for (let i = 0; i < CONTAINER_COUNT; i++) {
      const slot = this.renderSlot(inv.containers[i] ?? null, `c${i}`, () => this.onContainerClick(i));
      slot.setAttribute('data-testid', `inv-container-${i}`);
      const ui = this.invDeps.getUILayout();
      if (ui.selectedInventoryContainerIndex === i) {
        slot.classList.add('inv-slot-selected');
      }
      this.containerGrid.appendChild(slot);
    }

    this.subSlotGrid.textContent = '';
    const ui = this.invDeps.getUILayout();
    const selectedIdx = ui.selectedInventoryContainerIndex;
    if (selectedIdx !== null && inv.bagContents[selectedIdx]) {
      const sub = inv.bagContents[selectedIdx]!;
      for (let i = 0; i < sub.length; i++) {
        const slot = this.renderSlot(sub[i] ?? null, `s${selectedIdx}-${i}`);
        slot.setAttribute('data-testid', `inv-sub-${selectedIdx}-${i}`);
        this.subSlotGrid.appendChild(slot);
      }
    }
  }

  private renderSlot(
    item: ItemInstance | null,
    key: string,
    onClick?: () => void,
  ): HTMLElement {
    const el = document.createElement('div');
    el.className = 'inv-slot';
    el.dataset.key = key;
    if (item) {
      const def = this.invDeps.getItemDefinition(item.definitionId);
      el.draggable = true;
      el.classList.add('inv-slot-filled');
      el.addEventListener('dragstart', (e) => this.onDragStart(e, key));
      if (def) {
        el.appendChild(buildItemSprite(def));
        const q = item.quantity ?? 1;
        if (q > 1) {
          const badge = document.createElement('span');
          badge.className = 'inv-slot-quantity';
          badge.textContent = String(q);
          el.appendChild(badge);
        }
        this.invDeps.tooltipManager.attach(el, () => buildItemTooltip(def, q));
        // Right-click or double-click → quick equip (MMO convention)
        const equipHandler = (e: Event): void => {
          e.preventDefault();
          e.stopPropagation();
          this.tryEquip(key, def);
        };
        el.addEventListener('contextmenu', equipHandler);
        el.addEventListener('dblclick', equipHandler);
      } else {
        el.textContent = item.definitionId.slice(0, 6);
      }
    }
    el.addEventListener('dragover', (e) => this.onDragOver(e));
    el.addEventListener('drop', (e) => this.onDrop(e, key));
    if (onClick) el.addEventListener('click', onClick);
    return el;
  }

  private tryEquip(sourceKey: string, def: ItemDefinition): void {
    if (def.slot === 'inventory') return; // not equippable
    const from = this.parseSlotKey(sourceKey);
    if (!from) return;
    this.invDeps.equip(from, def.slot as EquipmentSlot);
    this.safeRender();
  }

  private parseSlotKey(key: string): ItemLocation | null {
    if (key.startsWith('c')) {
      const idx = parseInt(key.slice(1), 10);
      if (Number.isFinite(idx)) return { kind: 'container', index: idx };
    }
    if (key.startsWith('s')) {
      const m = key.slice(1).match(/^(\d+)-(\d+)$/);
      if (m) {
        return {
          kind: 'bag-sub',
          containerIndex: parseInt(m[1]!, 10),
          slotIndex: parseInt(m[2]!, 10),
        };
      }
    }
    return null;
  }

  private onContainerClick(index: number): void {
    const ui = this.invDeps.getUILayout();
    const next = ui.selectedInventoryContainerIndex === index ? null : index;
    this.invDeps.setSelectedContainer(next);
    this.safeRender();
  }

  private onDragStart(e: DragEvent, sourceKey: string): void {
    if (!e.dataTransfer) return;
    e.dataTransfer.setData(DRAG_MIME, sourceKey);
    e.dataTransfer.effectAllowed = 'move';
  }

  private onDragOver(e: DragEvent): void {
    if (e.dataTransfer?.types.includes(DRAG_MIME)) {
      e.preventDefault();
    }
  }

  private onDrop(e: DragEvent, _targetKey: string): void {
    if (!e.dataTransfer) return;
    const sourceKey = e.dataTransfer.getData(DRAG_MIME);
    if (!sourceKey) return;
    // v1.0: drop-to-rearrange is acknowledged but actual moveItem dispatch is
    // deferred until CharacterSystem exposes a moveItem(from, to) ItemLocation API.
    // This file's purpose is to lay the DnD plumbing; the integration is a one-line
    // hook-up in a later iteration.
  }
}
