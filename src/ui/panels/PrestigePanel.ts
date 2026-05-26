import { GameEvent } from '@/core/GameEvents';
import { PanelId, type PrestigeBonusNode } from '@/data/types';
import {
  PRESTIGE_BONUS_CATEGORIES,
  type PrestigeBonusCategory,
} from '@/data/constants/PrestigeConstants';
import type { PrestigeSystem } from '@/systems/prestige/PrestigeSystem';
import type { CharacterSystem } from '@/systems/character/CharacterSystem';
import { fullTitledName } from '@/data/types';
import { Panel, type PanelDeps } from './Panel';

export interface PrestigePanelDeps extends PanelDeps {
  getPrestigeSystem: () => PrestigeSystem | null;
  getCharacterSystem: () => CharacterSystem | null;
  triggerAscend: () => void;
}

const CATEGORY_LABELS: Record<PrestigeBonusCategory, string> = {
  stat_bonus: 'Stats',
  xp_multiplier: 'XP',
  ap_multiplier: 'AP',
  starter_kit: 'Starter',
};

export class PrestigePanel extends Panel {
  constructor(private readonly preDeps: PrestigePanelDeps) {
    super(PanelId.PRESTIGE, preDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body prestige-panel-body';
    this.body = body;
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.PRESTIGE_ASCENDED, () => this.safeRender());
    this.subscribe(GameEvent.PRESTIGE_BONUS_PURCHASED, () => this.safeRender());
    this.subscribe(GameEvent.LEVEL_UP, () => this.safeRender());
  }

  render(): void {
    this.body.textContent = '';
    const prestige = this.preDeps.getPrestigeSystem();
    const character = this.preDeps.getCharacterSystem();
    if (!prestige || !character) return;

    const char = character.getCharacter();
    const tele = prestige.getTelemetry();

    const header = document.createElement('div');
    header.className = 'prestige-header';
    header.textContent = fullTitledName(char.name, tele.ascensionCount);
    this.body.appendChild(header);

    const balance = document.createElement('div');
    balance.className = 'prestige-balance';
    balance.setAttribute('data-testid', 'prestige-balance');
    balance.textContent = `Planar Shards: ${prestige.getPlanarShards()}  |  Ascensions: ${tele.ascensionCount}`;
    this.body.appendChild(balance);

    const ascendRow = document.createElement('div');
    ascendRow.className = 'prestige-ascend-row';
    const ascendBtn = document.createElement('button');
    ascendBtn.type = 'button';
    ascendBtn.className = 'evercrest-button-danger prestige-ascend-button';
    ascendBtn.setAttribute('data-testid', 'prestige-ascend-button');
    ascendBtn.textContent = 'Ascend Now';
    ascendBtn.disabled = !prestige.isAscensionAvailable();
    ascendBtn.addEventListener('click', () => this.preDeps.triggerAscend());
    ascendRow.appendChild(ascendBtn);
    this.body.appendChild(ascendRow);

    const grid = document.createElement('div');
    grid.className = 'prestige-grid';
    grid.setAttribute('role', 'grid');

    const nodes = prestige.getNodeDefinitions();
    for (const category of PRESTIGE_BONUS_CATEGORIES) {
      const col = document.createElement('div');
      col.className = 'prestige-col';
      col.dataset.category = category;

      const colHead = document.createElement('div');
      colHead.className = 'prestige-col-head';
      colHead.textContent = CATEGORY_LABELS[category];
      col.appendChild(colHead);

      const categoryNodes = nodes.filter((n) => n.category === category);
      for (const node of categoryNodes) {
        col.appendChild(this.buildNode(prestige, node));
      }
      grid.appendChild(col);
    }
    this.body.appendChild(grid);
  }

  private buildNode(prestige: PrestigeSystem, node: PrestigeBonusNode): HTMLElement {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'prestige-node';
    cell.setAttribute('data-testid', `prestige-node-${node.id}`);
    cell.dataset.tier = String(node.tier);

    const owned = prestige.isNodeOwned(node.id);
    const affordable = prestige.isNodeAffordable(node.id);

    if (owned) cell.classList.add('owned');
    else if (affordable) cell.classList.add('affordable');
    else cell.classList.add('locked');

    cell.textContent = `T${node.tier} (${node.baseCost})`;
    cell.setAttribute(
      'aria-label',
      `${CATEGORY_LABELS[node.category]} tier ${node.tier} — cost ${node.baseCost} shards — ${
        owned ? 'owned' : affordable ? 'affordable' : 'locked'
      }`,
    );
    if (owned || !affordable) {
      cell.setAttribute('aria-disabled', 'true');
    }
    cell.addEventListener('click', () => {
      if (owned || !affordable) return;
      const result = prestige.purchaseNode(node.id);
      if (result.ok) this.safeRender();
    });
    return cell;
  }
}
