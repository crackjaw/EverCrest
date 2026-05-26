import type { GameManager } from '@/boot/GameManager';
import { GameEvent } from '@/core/GameEvents';
import {
  CONTAINER_COUNT,
  type InventoryState,
  type ItemDefinition,
  type ItemInstance,
} from '@/data/types';
import type { ItemLocation } from '@/systems/inventory/ItemLocation';
import { buildItemSprite } from '../helpers/itemSprite';

let activeOverlay: HTMLElement | null = null;

interface InventoryEntry {
  item: ItemInstance;
  def: ItemDefinition;
  location: ItemLocation;
}

export const MerchantOverlay = {
  show(gameManager: GameManager): void {
    if (activeOverlay) return;

    const overlay = document.createElement('div');
    overlay.className = 'evercrest-modal-blocker';
    overlay.setAttribute('data-testid', 'merchant-overlay');

    const panel = document.createElement('div');
    panel.className = 'evercrest-modal-panel merchant-panel';

    const heading = document.createElement('h2');
    heading.textContent = 'Wandering Merchant';
    panel.appendChild(heading);

    const flavor = document.createElement('p');
    flavor.className = 'merchant-flavor';
    flavor.textContent = '"Got coin? I\'ll take anything off your hands."';
    panel.appendChild(flavor);

    const status = document.createElement('div');
    status.className = 'merchant-status';
    status.setAttribute('data-testid', 'merchant-copper');
    panel.appendChild(status);

    const list = document.createElement('div');
    list.className = 'merchant-list';
    list.setAttribute('data-testid', 'merchant-list');
    panel.appendChild(list);

    const refresh = (): void => {
      const entries = collectInventory(gameManager);
      status.textContent = `Copper: ${gameManager.characterSystem?.getInventory().copper.toLocaleString() ?? 0}`;
      list.textContent = '';

      if (entries.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'merchant-empty';
        empty.textContent = 'Nothing to sell.';
        list.appendChild(empty);
        return;
      }

      for (const entry of entries) {
        list.appendChild(buildEntryRow(entry, gameManager, refresh));
      }
    };

    const buttonRow = document.createElement('div');
    buttonRow.className = 'evercrest-button-row merchant-button-row';

    const sellTrashBtn = document.createElement('button');
    sellTrashBtn.type = 'button';
    sellTrashBtn.textContent = 'Sell All Trash';
    sellTrashBtn.setAttribute('data-testid', 'merchant-sell-trash');
    sellTrashBtn.addEventListener('click', () => {
      const entries = collectInventory(gameManager).filter((e) => e.def.itemType === 'quest');
      for (const entry of entries) sellOne(entry, gameManager);
      refresh();
    });
    buttonRow.appendChild(sellTrashBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close';
    closeBtn.setAttribute('data-testid', 'merchant-close');
    closeBtn.addEventListener('click', () => MerchantOverlay.hide());
    buttonRow.appendChild(closeBtn);
    panel.appendChild(buttonRow);

    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    activeOverlay = overlay;
    refresh();
  },

  hide(): void {
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  },
};

function collectInventory(gameManager: GameManager): InventoryEntry[] {
  const cs = gameManager.characterSystem;
  if (!cs) return [];
  const inv = cs.getInventory();
  const entries: InventoryEntry[] = [];
  for (let i = 0; i < CONTAINER_COUNT; i++) {
    const item = inv.containers[i];
    if (!item) continue;
    const def = gameManager.dataManager.getItem(item.definitionId);
    if (!def) continue;
    // Skip bags so the player doesn't accidentally sell their carrying capacity
    if (def.bagSlots) continue;
    if (def.noDrop) continue;
    entries.push({ item, def, location: { kind: 'container', index: i } });
  }
  for (let ci = 0; ci < inv.bagContents.length; ci++) {
    const bag = inv.bagContents[ci] ?? [];
    for (let si = 0; si < bag.length; si++) {
      const item = bag[si];
      if (!item) continue;
      const def = gameManager.dataManager.getItem(item.definitionId);
      if (!def || def.noDrop) continue;
      entries.push({
        item,
        def,
        location: { kind: 'bag-sub', containerIndex: ci, slotIndex: si },
      });
    }
  }
  return entries;
}

function buildEntryRow(
  entry: InventoryEntry,
  gameManager: GameManager,
  refresh: () => void,
): HTMLElement {
  const row = document.createElement('div');
  row.className = 'merchant-row';
  row.setAttribute('data-testid', `merchant-row-${entry.item.instanceId}`);
  if (entry.def.itemType === 'quest') row.classList.add('is-trash');

  const sprite = document.createElement('div');
  sprite.className = 'merchant-row-sprite';
  sprite.appendChild(buildItemSprite(entry.def));
  row.appendChild(sprite);

  const meta = document.createElement('div');
  meta.className = 'merchant-row-meta';
  const name = document.createElement('div');
  name.className = 'merchant-row-name';
  const q = entry.item.quantity ?? 1;
  name.textContent = q > 1 ? `${entry.def.name} × ${q}` : entry.def.name;
  meta.appendChild(name);
  const sub = document.createElement('div');
  sub.className = 'merchant-row-sub';
  const total = entry.def.sellPrice * q;
  sub.textContent = q > 1
    ? `${entry.def.rarity}  ·  ${entry.def.sellPrice}cp ea (${total}cp total)`
    : `${entry.def.rarity}  ·  ${entry.def.sellPrice}cp`;
  meta.appendChild(sub);
  row.appendChild(meta);

  const sellBtn = document.createElement('button');
  sellBtn.type = 'button';
  sellBtn.className = 'merchant-row-sell';
  sellBtn.textContent = 'Sell';
  sellBtn.setAttribute('data-testid', `merchant-sell-${entry.item.instanceId}`);
  sellBtn.addEventListener('click', () => {
    sellOne(entry, gameManager);
    refresh();
  });
  row.appendChild(sellBtn);

  return row;
}

function sellOne(entry: InventoryEntry, gameManager: GameManager): void {
  const cs = gameManager.characterSystem;
  if (!cs) return;
  const inv = cs.getInventory() as InventoryState;
  // Remove the whole stack from the slot (single sale = entire stack)
  if (entry.location.kind === 'container') {
    inv.containers[entry.location.index] = null;
  } else if (entry.location.kind === 'bag-sub') {
    const bag = inv.bagContents[entry.location.containerIndex];
    if (bag) bag[entry.location.slotIndex] = null;
  }
  const quantity = entry.item.quantity ?? 1;
  inv.copper += entry.def.sellPrice * quantity;
  gameManager.eventBus.emit(GameEvent.STAT_CHANGED, { stat: 'inventory' });
  gameManager.eventBus.emit(GameEvent.SAVE_REQUESTED, {});
}
