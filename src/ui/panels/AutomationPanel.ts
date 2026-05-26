import { GameEvent } from '@/core/GameEvents';
import {
  type AutomationAbilityDefinition,
  type AutomationAbilityIdValue,
  PanelId,
  type Result,
} from '@/data/types';
import { Panel, type PanelDeps } from './Panel';
import type { TooltipManager } from '../TooltipManager';

export interface AutomationPanelDeps extends PanelDeps {
  getAbilities: () => readonly AutomationAbilityDefinition[];
  getApBalance: () => number;
  isUnlocked: (id: AutomationAbilityIdValue) => boolean;
  isCampScriptActive: () => boolean;
  getCurrentLevel: () => number;
  purchaseAbility: (id: AutomationAbilityIdValue) => Result;
  toggleCampScript: () => Result;
  tooltipManager: TooltipManager;
}

export class AutomationPanel extends Panel {
  constructor(private readonly autoDeps: AutomationPanelDeps) {
    super(PanelId.AUTOMATION, autoDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body automation-body';
    this.body = body;
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.AP_GAINED, () => this.safeRender());
    this.subscribe(GameEvent.AUTOMATION_ABILITY_PURCHASED, () => this.safeRender());
    this.subscribe(GameEvent.CAMP_SCRIPT_TOGGLED, () => this.safeRender());
    this.subscribe(GameEvent.LEVEL_UP, () => this.safeRender());
  }

  render(): void {
    this.body.textContent = '';

    const balance = document.createElement('div');
    balance.className = 'automation-balance';
    balance.setAttribute('data-testid', 'automation-balance');
    balance.textContent = `Automation Points: ${this.autoDeps.getApBalance()}`;
    this.body.appendChild(balance);

    const description = document.createElement('div');
    description.className = 'automation-description';
    description.textContent = 'Earn AP from combat XP. Spend it to automate the grind.';
    this.body.appendChild(description);

    const list = document.createElement('div');
    list.className = 'automation-list';

    for (const ability of this.autoDeps.getAbilities()) {
      list.appendChild(this.buildAbilityRow(ability));
    }
    this.body.appendChild(list);
  }

  private buildAbilityRow(ability: AutomationAbilityDefinition): HTMLElement {
    const row = document.createElement('div');
    row.className = 'automation-row';
    row.setAttribute('data-testid', `automation-row-${ability.id}`);

    const owned = this.autoDeps.isUnlocked(ability.id);
    const playerLevel = this.autoDeps.getCurrentLevel();
    const prereqsMet = ability.prerequisites.every((p) => this.autoDeps.isUnlocked(p));
    const levelMet = playerLevel >= ability.levelRequirement;
    const canAfford = this.autoDeps.getApBalance() >= ability.apCost;

    if (owned) row.classList.add('owned');
    else if (!levelMet || !prereqsMet) row.classList.add('locked');
    else if (canAfford) row.classList.add('affordable');
    else row.classList.add('too-expensive');

    const head = document.createElement('div');
    head.className = 'automation-row-head';

    const nameEl = document.createElement('span');
    nameEl.className = 'automation-row-name';
    nameEl.textContent = ability.name;
    head.appendChild(nameEl);

    const costEl = document.createElement('span');
    costEl.className = 'automation-row-cost';
    costEl.textContent = owned ? 'OWNED' : `${ability.apCost} AP`;
    head.appendChild(costEl);
    row.appendChild(head);

    const desc = document.createElement('div');
    desc.className = 'automation-row-desc';
    desc.textContent = ability.description;
    row.appendChild(desc);

    const meta = document.createElement('div');
    meta.className = 'automation-row-meta';
    const metaBits: string[] = [`Lvl ${ability.levelRequirement}`];
    if (ability.prerequisites.length > 0) {
      metaBits.push(`Requires: ${ability.prerequisites.join(', ')}`);
    }
    meta.textContent = metaBits.join('  ·  ');
    row.appendChild(meta);

    if (!owned) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'automation-row-button';
      btn.setAttribute('data-testid', `automation-buy-${ability.id}`);
      btn.textContent = 'Purchase';
      btn.disabled = !(levelMet && prereqsMet && canAfford);
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.autoDeps.purchaseAbility(ability.id);
        this.safeRender();
      });
      row.appendChild(btn);
    } else if (ability.id === 'camp_script') {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'automation-row-button';
      toggle.setAttribute('data-testid', 'automation-toggle-camp-script');
      const active = this.autoDeps.isCampScriptActive();
      toggle.textContent = active ? 'Active — Click to Stop' : 'Inactive — Click to Start';
      if (active) toggle.classList.add('active');
      toggle.addEventListener('pointerdown', (e) => e.stopPropagation());
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        this.autoDeps.toggleCampScript();
        this.safeRender();
      });
      row.appendChild(toggle);
    }

    return row;
  }
}
