import { GameEvent } from '@/core/GameEvents';
import type { BuffInstance } from '@/data/types';
import { PanelId } from '@/data/types';
import { Panel, type PanelDeps } from './Panel';

const REFRESH_INTERVAL_MS = 1000;

export interface BuffBarPanelDeps extends PanelDeps {
  getActiveBuffs: () => readonly BuffInstance[];
}

export class BuffBarPanel extends Panel {
  private refreshTimer: number | null = null;

  constructor(private readonly buffDeps: BuffBarPanelDeps) {
    super(PanelId.BUFF_BAR, buffDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body buff-bar-body';
    this.body = body;
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.BUFF_APPLIED, () => this.safeRender());
    this.subscribe(GameEvent.BUFF_EXPIRED, () => this.safeRender());
    this.refreshTimer = window.setInterval(() => this.safeRender(), REFRESH_INTERVAL_MS);
  }

  override dispose(): void {
    if (this.refreshTimer !== null) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
    super.dispose();
  }

  render(): void {
    const buffs = this.buffDeps.getActiveBuffs();
    const now = Date.now();
    this.body.textContent = '';
    for (const buff of buffs) {
      const slot = document.createElement('div');
      slot.className = 'buff-slot';
      slot.setAttribute('data-testid', `buff-${buff.spellId}`);
      slot.title = buff.spellId;

      const icon = document.createElement('div');
      icon.className = 'buff-icon';
      icon.textContent = '☆';
      slot.appendChild(icon);

      const time = document.createElement('div');
      time.className = 'buff-time';
      time.textContent = formatRemaining(buff.expiresAt - now);
      slot.appendChild(time);

      this.body.appendChild(slot);
    }
  }
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
