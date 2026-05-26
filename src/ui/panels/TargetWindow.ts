import { GameEvent } from '@/core/GameEvents';
import { PanelId, type CombatState, type MobInstance } from '@/data/types';
import { Panel, type PanelDeps } from './Panel';
import { CON_COLOR_CSS, calculateConColor } from '../helpers/conColor';

export interface TargetWindowDeps extends PanelDeps {
  getCombatState: () => CombatState;
  getMobInstance: (id: string) => MobInstance | null;
  getMobDefinition: (id: string) => { name: string; level: number; faction: string; con?: string | null } | undefined;
  getPlayerLevel: () => number;
}

export class TargetWindow extends Panel {
  constructor(private readonly targetDeps: TargetWindowDeps) {
    super(PanelId.TARGET_WINDOW, targetDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body target-window-body';
    this.body = body;
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.COMBAT_STARTED, () => this.safeRender());
    this.subscribe(GameEvent.COMBAT_ENDED, () => this.safeRender());
    this.subscribe(GameEvent.COMBAT_HIT, () => this.safeRender());
    this.subscribe(GameEvent.COMBAT_MOB_DIED, () => this.safeRender());
    this.subscribe(GameEvent.DAMAGE_DEALT, () => this.safeRender());
  }

  render(): void {
    const cs = this.targetDeps.getCombatState();
    this.body.textContent = '';

    if (!cs.inCombat || !cs.targetMobInstanceId) {
      const placeholder = document.createElement('div');
      placeholder.className = 'target-placeholder';
      placeholder.textContent = 'No target';
      this.body.appendChild(placeholder);
      return;
    }

    const inst = this.targetDeps.getMobInstance(cs.targetMobInstanceId);
    if (!inst) {
      this.body.textContent = '';
      return;
    }
    const def = this.targetDeps.getMobDefinition(inst.mobDefId);
    if (!def) return;

    const conColor = (def.con as ReturnType<typeof calculateConColor> | null | undefined) ?? calculateConColor(def.level, this.targetDeps.getPlayerLevel());

    const header = document.createElement('div');
    header.className = 'target-header';
    const nameEl = document.createElement('span');
    nameEl.className = 'target-name';
    nameEl.textContent = def.name;
    nameEl.style.color = CON_COLOR_CSS[conColor];
    const levelEl = document.createElement('span');
    levelEl.className = 'target-level';
    levelEl.textContent = `Lvl ${def.level}`;
    header.appendChild(nameEl);
    header.appendChild(levelEl);
    this.body.appendChild(header);

    const hpPct = Math.max(0, Math.min(100, (inst.currentHP / inst.maxHP) * 100));
    const hpBar = document.createElement('div');
    hpBar.className = 'target-hp-bar';
    const hpFill = document.createElement('div');
    hpFill.className = 'target-hp-fill';
    hpFill.style.width = `${hpPct}%`;
    hpBar.appendChild(hpFill);
    const hpLabel = document.createElement('div');
    hpLabel.className = 'target-hp-label';
    hpLabel.textContent = `${inst.currentHP}/${inst.maxHP} (${Math.round(hpPct)}%)`;
    this.body.appendChild(hpBar);
    this.body.appendChild(hpLabel);

    const factionEl = document.createElement('div');
    factionEl.className = 'target-faction';
    factionEl.textContent = `Faction: ${def.faction}`;
    this.body.appendChild(factionEl);
  }
}
