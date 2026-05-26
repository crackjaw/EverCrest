import { GameEvent } from '@/core/GameEvents';
import {
  PanelId,
  type CombatLogCategory,
  type CombatLogFilterState,
  type UILayoutState,
} from '@/data/types';
import { Panel, type PanelDeps } from './Panel';
import { CombatLogModel } from './CombatLogModel';

interface CombatLogPanelDeps extends PanelDeps {
  model: CombatLogModel;
  getFilters: () => CombatLogFilterState;
  setFilters: (next: CombatLogFilterState) => void;
}

const FILTER_LABELS: Record<keyof CombatLogFilterState, string> = {
  hitsToMob: 'Hits',
  hitsFromMob: 'Hits from',
  missByYou: 'You miss',
  missByMob: 'Mob misses',
  spellCast: 'Spell cast',
  spellHit: 'Spell hit',
  loot: 'Loot',
  xp: 'XP',
  system: 'System',
};

const FILTERS_COLLAPSED_KEY = 'evercrest_combat_filters_collapsed';

export class CombatLogPanel extends Panel {
  private filterHeader!: HTMLElement;
  private filterToggleBtn!: HTMLButtonElement;
  private filterRow!: HTMLElement;
  private messagesEl!: HTMLElement;
  private userScrolledUp = false;
  private jumpButton!: HTMLButtonElement;
  private filtersCollapsed = false;

  constructor(private readonly logDeps: CombatLogPanelDeps) {
    super(PanelId.COMBAT_LOG, logDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body combat-log-body';
    this.body = body;

    // Collapsible filter section header + toggle button
    this.filtersCollapsed = this.readCollapsedPref();
    this.filterHeader = document.createElement('div');
    this.filterHeader.className = 'combat-log-filter-header';
    this.filterToggleBtn = document.createElement('button');
    this.filterToggleBtn.type = 'button';
    this.filterToggleBtn.className = 'combat-log-filter-toggle';
    this.filterToggleBtn.setAttribute('data-testid', 'combat-log-filter-toggle');
    this.filterToggleBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.filterToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.filtersCollapsed = !this.filtersCollapsed;
      this.writeCollapsedPref(this.filtersCollapsed);
      this.applyCollapsedState();
    });
    this.filterHeader.appendChild(this.filterToggleBtn);
    body.appendChild(this.filterHeader);

    this.filterRow = document.createElement('div');
    this.filterRow.className = 'combat-log-filter-row';
    this.buildFilterCheckboxes();
    body.appendChild(this.filterRow);
    this.applyCollapsedState();

    this.jumpButton = document.createElement('button');
    this.jumpButton.type = 'button';
    this.jumpButton.className = 'combat-log-jump-button';
    this.jumpButton.textContent = '↓ Jump to Latest';
    this.jumpButton.setAttribute('data-testid', 'combat-log-jump');
    this.jumpButton.style.display = 'none';
    this.jumpButton.addEventListener('click', () => this.jumpToLatest());
    body.appendChild(this.jumpButton);

    this.messagesEl = document.createElement('div');
    this.messagesEl.className = 'combat-log-messages';
    this.messagesEl.setAttribute('data-testid', 'combat-log-messages');
    this.messagesEl.setAttribute('aria-live', 'polite');
    this.messagesEl.addEventListener('scroll', () => this.onScroll());
    body.appendChild(this.messagesEl);
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.COMBAT_HIT, (p) => {
      const cat: CombatLogCategory = p.attackerId === 'player' ? 'hits_to_mob' : 'hits_from_mob';
      const text = p.attackerId === 'player'
        ? `You hit for ${p.damage}.`
        : `An attacker hits you for ${p.damage}.`;
      this.logDeps.model.push(cat, text);
      this.safeRender();
    });
    this.subscribe(GameEvent.COMBAT_MISS, (p) => {
      const cat: CombatLogCategory = p.attackerId === 'player' ? 'miss_by_you' : 'miss_by_mob';
      const text = p.attackerId === 'player' ? 'You miss.' : 'An attacker misses you.';
      this.logDeps.model.push(cat, text);
      this.safeRender();
    });
    this.subscribe(GameEvent.COMBAT_SPELL, (p) => {
      this.logDeps.model.push('spell_hit', `Spell ${p.spellId} hits.`);
      this.safeRender();
    });
    this.subscribe(GameEvent.SPELL_CAST_STARTED, (p) => {
      this.logDeps.model.push('spell_cast', `Casting ${p.spellId}...`);
      this.safeRender();
    });
    this.subscribe(GameEvent.SPELL_CAST_COMPLETED, (p) => {
      this.logDeps.model.push('spell_cast', `${p.spellId} cast complete.`);
      this.safeRender();
    });
    this.subscribe(GameEvent.ITEM_LOOTED, (p) => {
      this.logDeps.model.push('loot', `You loot: ${p.itemId}`);
      this.safeRender();
    });
    this.subscribe(GameEvent.XP_GAINED, (p) => {
      this.logDeps.model.push('xp', `You gain ${p.amount} XP.`);
      this.safeRender();
    });
    this.subscribe(GameEvent.LEVEL_UP, (p) => {
      this.logDeps.model.push('system', `Level up! ${p.oldLevel} → ${p.newLevel}.`);
      this.safeRender();
    });
    this.subscribe(GameEvent.ZONE_CHANGED, (p) => {
      this.logDeps.model.push('system', `Entered ${p.toZoneId}.`);
      this.safeRender();
    });
  }

  render(): void {
    const filters = this.logDeps.getFilters();
    const visible = this.logDeps.model.getVisible(filters);

    this.messagesEl.textContent = '';
    for (const entry of visible) {
      const row = document.createElement('div');
      row.className = `combat-log-msg combat-log-msg-${entry.category}`;
      const time = new Date(entry.timestamp);
      const hh = String(time.getHours()).padStart(2, '0');
      const mm = String(time.getMinutes()).padStart(2, '0');
      const ss = String(time.getSeconds()).padStart(2, '0');
      row.textContent = `[${hh}:${mm}:${ss}] ${entry.text}`;
      this.messagesEl.appendChild(row);
    }

    if (!this.userScrolledUp) {
      this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
    }
    this.jumpButton.style.display = this.userScrolledUp ? 'block' : 'none';
  }

  private applyCollapsedState(): void {
    this.filterRow.style.display = this.filtersCollapsed ? 'none' : '';
    this.filterToggleBtn.textContent = this.filtersCollapsed ? '▶ Filters' : '▼ Filters';
    this.filterToggleBtn.setAttribute(
      'aria-expanded',
      this.filtersCollapsed ? 'false' : 'true',
    );
  }

  private readCollapsedPref(): boolean {
    try {
      return localStorage.getItem(FILTERS_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private writeCollapsedPref(v: boolean): void {
    try {
      localStorage.setItem(FILTERS_COLLAPSED_KEY, String(v));
    } catch {
      // cosmetic preference; ignore quota errors
    }
  }

  private buildFilterCheckboxes(): void {
    const filters = this.logDeps.getFilters();
    for (const key of Object.keys(filters) as (keyof CombatLogFilterState)[]) {
      const label = document.createElement('label');
      label.className = 'combat-log-filter-label';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = filters[key];
      checkbox.setAttribute('data-testid', `combat-log-filter-${key}`);
      checkbox.addEventListener('change', () => {
        const next = { ...this.logDeps.getFilters(), [key]: checkbox.checked };
        this.logDeps.setFilters(next);
        this.safeRender();
      });
      label.appendChild(checkbox);
      label.appendChild(document.createTextNode(FILTER_LABELS[key]));
      this.filterRow.appendChild(label);
    }
  }

  private onScroll(): void {
    const isAtBottom =
      this.messagesEl.scrollTop + this.messagesEl.clientHeight >= this.messagesEl.scrollHeight - 4;
    this.userScrolledUp = !isAtBottom;
    this.jumpButton.style.display = this.userScrolledUp ? 'block' : 'none';
  }

  private jumpToLatest(): void {
    this.userScrolledUp = false;
    this.messagesEl.scrollTop = this.messagesEl.scrollHeight;
    this.jumpButton.style.display = 'none';
  }
}

// Re-export to silence unused-warning in some bundlers
export type { UILayoutState };
