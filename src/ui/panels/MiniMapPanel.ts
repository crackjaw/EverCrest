import { GameEvent } from '@/core/GameEvents';
import {
  PanelId,
  type MobInstance,
  type Result,
  type ZoneConnection,
  type ZoneDefinition,
} from '@/data/types';
import { Panel, type PanelDeps } from './Panel';
import { mapToMinimapCoords } from '../helpers/mapToMinimapCoords';

export interface MiniMapPanelDeps extends PanelDeps {
  getActiveZone: () => ZoneDefinition | undefined;
  getActiveMobs: () => readonly MobInstance[];
  getZoneById: (zoneId: string) => ZoneDefinition | undefined;
  getPlayerLevel: () => number;
  isInCombat: () => boolean;
  travelTo: (zoneId: string) => Result;
}

export class MiniMapPanel extends Panel {
  private canvas: HTMLCanvasElement | null = null;
  private exitsContainer: HTMLElement | null = null;

  constructor(private readonly mapDeps: MiniMapPanelDeps) {
    super(PanelId.MINI_MAP, mapDeps);
  }

  buildBody(body: HTMLElement): void {
    body.className = 'panel-body minimap-body';
    this.body = body;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'minimap-canvas';
    this.canvas.width = 220;
    this.canvas.height = 140;
    body.appendChild(this.canvas);

    const exits = document.createElement('div');
    exits.className = 'minimap-exits';
    exits.setAttribute('data-testid', 'minimap-exits');
    body.appendChild(exits);
    this.exitsContainer = exits;
  }

  protected override setupSubscriptions(): void {
    this.subscribe(GameEvent.ZONE_CHANGED, () => this.safeRender());
    this.subscribe(GameEvent.MOB_SPAWNED, () => this.safeRender());
    this.subscribe(GameEvent.MOB_DESPAWNED, () => this.safeRender());
    this.subscribe(GameEvent.COMBAT_MOB_DIED, () => this.safeRender());
    this.subscribe(GameEvent.LEVEL_UP, () => this.safeRender());
    this.subscribe(GameEvent.COMBAT_STARTED, () => this.safeRender());
    this.subscribe(GameEvent.COMBAT_ENDED, () => this.safeRender());
  }

  render(): void {
    if (!this.canvas) return;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, W, H);

    const zone = this.mapDeps.getActiveZone();
    if (!zone) {
      ctx.fillStyle = '#888';
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('No zone', W / 2, H / 2);
      return;
    }

    // Zone name
    ctx.fillStyle = '#d4a017';
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(zone.name, 6, 14);

    // Mob dots
    const mobs = this.mapDeps.getActiveMobs();
    ctx.fillStyle = '#e0c43c';
    for (const mob of mobs) {
      if (!mob.position) continue;
      const { x, y } = mapToMinimapCoords(mob.position.x, mob.position.y, W, H);
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Zone exits as triangles at edges
    ctx.fillStyle = '#65d44a';
    zone.connections.forEach((_, idx) => {
      const angle = (idx / Math.max(1, zone.connections.length)) * Math.PI * 2;
      const x = W / 2 + Math.cos(angle) * (W / 2 - 8);
      const y = H / 2 + Math.sin(angle) * (H / 2 - 8);
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x - 4, y + 4);
      ctx.lineTo(x + 4, y + 4);
      ctx.closePath();
      ctx.fill();
    });

    // Player (center)
    ctx.fillStyle = '#d4a017';
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    this.renderExits(zone);
  }

  private renderExits(zone: ZoneDefinition): void {
    if (!this.exitsContainer) return;
    this.exitsContainer.textContent = '';

    const header = document.createElement('div');
    header.className = 'minimap-exits-header';
    header.textContent = zone.connections.length === 0 ? 'No exits' : 'Exits';
    this.exitsContainer.appendChild(header);

    const inCombat = this.mapDeps.isInCombat();
    const playerLevel = this.mapDeps.getPlayerLevel();

    for (const conn of zone.connections) {
      const target = this.mapDeps.getZoneById(conn.toZoneId);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'minimap-exit-button';
      row.setAttribute('data-testid', `minimap-exit-${conn.toZoneId}`);

      const labelText = target?.name ?? conn.toZoneId;
      const lock = this.lockReason(conn, target, playerLevel, inCombat);
      row.textContent = lock ? `${labelText} — ${lock}` : labelText;

      if (lock) {
        row.disabled = true;
        row.classList.add('locked');
      } else {
        row.addEventListener('pointerdown', (e) => e.stopPropagation());
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          this.mapDeps.travelTo(conn.toZoneId);
        });
      }
      this.exitsContainer.appendChild(row);
    }
  }

  private lockReason(
    conn: ZoneConnection,
    target: ZoneDefinition | undefined,
    playerLevel: number,
    inCombat: boolean,
  ): string | null {
    if (!target) return 'unreachable';
    if (inCombat) return 'in combat';
    if (conn.unlockCondition?.type === 'level') {
      if (playerLevel < conn.unlockCondition.requiredLevel) {
        return `requires lvl ${conn.unlockCondition.requiredLevel}`;
      }
    }
    if (conn.unlockCondition?.type === 'item') {
      return 'requires item';
    }
    if (conn.unlockCondition?.type === 'quest') {
      return 'requires quest';
    }
    return null;
  }
}
