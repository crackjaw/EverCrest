import Phaser from 'phaser';
import type { GameManager } from '@/boot/GameManager';
import { GameEvent } from '@/core/GameEvents';
import { Logger } from '@/utils/Logger';
import type { MobInstance, ZoneDefinition } from '@/data/types';

interface ZoneTheme {
  skyTop: number;
  skyBottom: number;
  groundTop: number;
  groundBottom: number;
  accent: number;
  particle: number;
  ambientLabel: string;
}

const ZONE_THEMES: Record<string, ZoneTheme> = {
  surefall_glade: {
    skyTop: 0x1a3a1a,
    skyBottom: 0x2c5a2c,
    groundTop: 0x3a4a1a,
    groundBottom: 0x1a2a0a,
    accent: 0x88cc44,
    particle: 0xa8dc88,
    ambientLabel: 'A peaceful forest glade',
  },
  blackburrow: {
    skyTop: 0x0a0a14,
    skyBottom: 0x1a1a28,
    groundTop: 0x2a2a36,
    groundBottom: 0x141420,
    accent: 0x6a5a8c,
    particle: 0x44446a,
    ambientLabel: 'Damp gnoll-warren caves',
  },
  everfrost: {
    skyTop: 0x1a2a4a,
    skyBottom: 0x3a5a8a,
    groundTop: 0xbacae8,
    groundBottom: 0x6a8aaa,
    accent: 0xddeeff,
    particle: 0xffffff,
    ambientLabel: 'Frozen tundra',
  },
  highpass_hold: {
    skyTop: 0x3a3a3a,
    skyBottom: 0x5a5a5a,
    groundTop: 0x4a4a4a,
    groundBottom: 0x2a2a2a,
    accent: 0xaa8855,
    particle: 0x886644,
    ambientLabel: 'Mountain pass fortress',
  },
  kithicor_forest: {
    skyTop: 0x150a25,
    skyBottom: 0x2a1a3a,
    groundTop: 0x1f1a2a,
    groundBottom: 0x0a0a14,
    accent: 0x8855aa,
    particle: 0x6644aa,
    ambientLabel: 'Haunted Kithicor at night',
  },
  plane_of_power: {
    skyTop: 0x000000,
    skyBottom: 0x0a0a1a,
    groundTop: 0x1a1a2a,
    groundBottom: 0x000000,
    accent: 0xddccaa,
    particle: 0xffffff,
    ambientLabel: 'A liminal plane',
  },
};

const DEFAULT_THEME: ZoneTheme = ZONE_THEMES.surefall_glade!;

interface MobSpriteEls {
  body: Phaser.GameObjects.Graphics;
  nameLabel: Phaser.GameObjects.Text;
  hpBarBg: Phaser.GameObjects.Rectangle;
  hpBarFill: Phaser.GameObjects.Rectangle;
  baseX: number;
  baseY: number;
  bobPhase: number;
  targetRing: Phaser.GameObjects.Graphics;
}

interface PlayerSpriteEls {
  body: Phaser.GameObjects.Graphics;
  classIcon: Phaser.GameObjects.Text;
  nameLabel: Phaser.GameObjects.Text;
}

/**
 * Primary in-game scene. Renders a procedural zone background, the player,
 * and visible mobs. Subscribes to world events for live updates.
 */
export class GameScene extends Phaser.Scene {
  private skyGradient: Phaser.GameObjects.Graphics | null = null;
  private groundGradient: Phaser.GameObjects.Graphics | null = null;
  private sceneryLayer: Phaser.GameObjects.Container | null = null;
  private particleEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private particleTexture: string | null = null;
  private zoneNameText: Phaser.GameObjects.Text | null = null;
  private zoneAmbientText: Phaser.GameObjects.Text | null = null;
  private playerSprite: PlayerSpriteEls | null = null;
  private playerHpBar: Phaser.GameObjects.Rectangle | null = null;
  private playerHpFill: Phaser.GameObjects.Rectangle | null = null;
  private playerMpBar: Phaser.GameObjects.Rectangle | null = null;
  private playerMpFill: Phaser.GameObjects.Rectangle | null = null;
  private mobSprites: Map<string, MobSpriteEls> = new Map();
  private unsubscribes: (() => void)[] = [];
  private currentZoneId: string | null = null;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    const gameManager = this.registry.get('gameManager') as GameManager | undefined;
    if (!gameManager) {
      Logger.warn('GameScene started without GameManager');
      return;
    }

    // Sync the CRT scanline effect with the persisted setting on every scene entry.
    document.body.classList.toggle(
      'crt-scanline',
      gameManager.gameState.settings.display.crtScanlineOverlay,
    );

    this.createParticleTexture();

    const world = gameManager.gameState.world as { activeZoneId?: string };
    const zoneId = world.activeZoneId ?? 'surefall_glade';
    this.renderZone(zoneId, gameManager);

    this.buildPlayer(gameManager);
    this.refreshMobs(gameManager);

    const bus = gameManager.eventBus;
    this.unsubscribes.push(
      bus.on(GameEvent.ZONE_CHANGED, ({ toZoneId }) => {
        this.renderZone(toZoneId, gameManager);
        this.clearAllMobs();
        this.refreshMobs(gameManager);
      }),
      bus.on(GameEvent.MOB_SPAWNED, () => this.refreshMobs(gameManager)),
      bus.on(GameEvent.MOB_DESPAWNED, ({ mobInstanceId }) => this.removeMob(mobInstanceId)),
      bus.on(GameEvent.STAT_CHANGED, () => this.refreshPlayerBars(gameManager)),
      bus.on(GameEvent.LEVEL_UP, () => this.refreshPlayerLabel(gameManager)),
      bus.on(GameEvent.COMBAT_HIT, () => this.refreshPlayerBars(gameManager)),
      bus.on(GameEvent.DAMAGE_DEALT, ({ targetId, damage }) => {
        this.flashMobHit(targetId, damage);
        this.refreshMobs(gameManager);
      }),
      bus.on(GameEvent.TARGET_CHANGED, ({ mobInstanceId }) => {
        this.applyTargetHighlight(mobInstanceId);
      }),
    );

    this.events.on(Phaser.Scenes.Events.UPDATE, (_t: number, dt: number) =>
      this.tick(dt, gameManager),
    );

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const unsub of this.unsubscribes) unsub();
      this.unsubscribes = [];
      this.clearAllMobs();
    });
  }

  // ─────────────────────────── Zone Rendering ───────────────────────────

  private renderZone(zoneId: string, gameManager: GameManager): void {
    this.currentZoneId = zoneId;
    const theme = ZONE_THEMES[zoneId] ?? DEFAULT_THEME;
    const zone = gameManager.dataManager.getZone(zoneId);

    this.drawBackground(theme);
    this.drawScenery(zoneId);
    this.drawZoneTitle(zone, theme);
    this.setupParticles(theme);
  }

  // ─────────────────────────── Scenery ───────────────────────────

  private drawScenery(zoneId: string): void {
    if (this.sceneryLayer) {
      this.sceneryLayer.destroy(true);
      this.sceneryLayer = null;
    }
    const layer = this.add.container(0, 0);
    layer.setDepth(-90);
    this.sceneryLayer = layer;

    switch (zoneId) {
      case 'surefall_glade':
        this.drawForestScenery(layer);
        break;
      case 'blackburrow':
        this.drawCaveScenery(layer);
        break;
      case 'everfrost':
        this.drawTundraScenery(layer);
        break;
      case 'highpass_hold':
        this.drawFortressScenery(layer);
        break;
      case 'kithicor_forest':
        this.drawHauntedScenery(layer);
        break;
      case 'plane_of_power':
        this.drawPlanarScenery(layer);
        break;
      default:
        this.drawForestScenery(layer);
    }
  }

  private drawForestScenery(layer: Phaser.GameObjects.Container): void {
    const { width, height } = this.scale;
    const horizonY = height * 0.65;

    // Sun (high right)
    const sun = this.add.graphics();
    sun.fillStyle(0xfff4c0, 0.9);
    sun.fillCircle(width * 0.85, horizonY * 0.25, 28);
    sun.fillStyle(0xfff4c0, 0.3);
    sun.fillCircle(width * 0.85, horizonY * 0.25, 50);
    layer.add(sun);

    // Distant mountains
    const mountains = this.add.graphics();
    mountains.fillStyle(0x223a22, 0.7);
    mountains.beginPath();
    mountains.moveTo(0, horizonY);
    let mx = 0;
    while (mx < width) {
      const peakX = mx + 80 + this.rand(80);
      const peakY = horizonY - 40 - this.rand(60);
      mountains.lineTo(peakX, peakY);
      mx = peakX;
    }
    mountains.lineTo(width, horizonY);
    mountains.closePath();
    mountains.fillPath();
    layer.add(mountains);

    // Back tree layer (small darker triangles)
    const backTrees = this.add.graphics();
    backTrees.fillStyle(0x1a2a14, 0.85);
    for (let x = 0; x < width; x += 35) {
      const tx = x + this.rand(10);
      const tHeight = 50 + this.rand(40);
      this.drawTreeTriangle(backTrees, tx, horizonY, tHeight, 18);
    }
    layer.add(backTrees);

    // Mid tree layer
    const midTrees = this.add.graphics();
    midTrees.fillStyle(0x0e1e08, 0.95);
    for (let x = -20; x < width + 20; x += 70) {
      const tx = x + this.rand(20);
      const tHeight = 90 + this.rand(40);
      this.drawTreeTriangle(midTrees, tx, horizonY + 10, tHeight, 28);
    }
    layer.add(midTrees);

    // Foreground grass tufts
    const grass = this.add.graphics();
    grass.fillStyle(0x2a4a14, 1);
    for (let x = 0; x < width; x += 12) {
      const gx = x + this.rand(6);
      const gh = 8 + this.rand(10);
      grass.fillTriangle(gx, height, gx - 4, height - gh, gx + 4, height - gh);
    }
    layer.add(grass);

    // Wildflower dots
    const flowers = this.add.graphics();
    for (let i = 0; i < 30; i++) {
      const fx = this.rand(width);
      const fy = horizonY + 20 + this.rand(height - horizonY - 30);
      const color = [0xffffff, 0xffeb99, 0xff99cc, 0xddccff][i % 4]!;
      flowers.fillStyle(color, 0.85);
      flowers.fillCircle(fx, fy, 2);
    }
    layer.add(flowers);
  }

  private drawTreeTriangle(
    g: Phaser.GameObjects.Graphics,
    x: number,
    baseY: number,
    h: number,
    w: number,
  ): void {
    // Layered conifer silhouette: trunk + 3 stacked triangles
    g.fillRect(x - 2, baseY - h * 0.15, 4, h * 0.15);
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const tw = w * (1 - t * 0.4);
      const ty = baseY - h + h * t;
      g.fillTriangle(x - tw / 2, ty + h * 0.35, x + tw / 2, ty + h * 0.35, x, ty);
    }
  }

  private drawCaveScenery(layer: Phaser.GameObjects.Container): void {
    const { width, height } = this.scale;

    // Cave mouth vignette: dark borders left/right framing the view
    const left = this.add.graphics();
    left.fillStyle(0x0a0810, 0.95);
    left.beginPath();
    left.moveTo(0, 0);
    left.lineTo(width * 0.18, 0);
    let cy = 0;
    while (cy < height) {
      const ex = width * (0.18 - 0.06 * Math.sin((cy / height) * Math.PI * 3));
      left.lineTo(ex, cy);
      cy += 20;
    }
    left.lineTo(width * 0.18, height);
    left.lineTo(0, height);
    left.closePath();
    left.fillPath();
    layer.add(left);

    const right = this.add.graphics();
    right.fillStyle(0x0a0810, 0.95);
    right.beginPath();
    right.moveTo(width, 0);
    right.lineTo(width * 0.82, 0);
    let cy2 = 0;
    while (cy2 < height) {
      const ex = width * (0.82 + 0.06 * Math.sin((cy2 / height) * Math.PI * 3));
      right.lineTo(ex, cy2);
      cy2 += 20;
    }
    right.lineTo(width * 0.82, height);
    right.lineTo(width, height);
    right.closePath();
    right.fillPath();
    layer.add(right);

    // Ceiling stalactites
    const stalac = this.add.graphics();
    stalac.fillStyle(0x1a1a24, 1);
    for (let x = width * 0.18; x < width * 0.82; x += 40) {
      const sx = x + this.rand(10);
      const sh = 30 + this.rand(30);
      stalac.fillTriangle(sx - 8, 0, sx + 8, 0, sx, sh);
    }
    layer.add(stalac);

    // Floor stalagmites
    const stalag = this.add.graphics();
    stalag.fillStyle(0x1a1a24, 1);
    for (let x = width * 0.18; x < width * 0.82; x += 50) {
      const sx = x + this.rand(15);
      const sh = 20 + this.rand(25);
      stalag.fillTriangle(sx - 10, height, sx + 10, height, sx, height - sh);
    }
    layer.add(stalag);

    // Glowing crystals (subtle)
    for (let i = 0; i < 6; i++) {
      const cx = width * 0.2 + this.rand(width * 0.6);
      const cyPos = height * 0.6 + this.rand(height * 0.3);
      const glow = this.add.graphics();
      glow.fillStyle(0x8866cc, 0.4);
      glow.fillCircle(cx, cyPos, 16);
      glow.fillStyle(0xccaaff, 0.9);
      glow.fillCircle(cx, cyPos, 4);
      layer.add(glow);
    }
  }

  private drawTundraScenery(layer: Phaser.GameObjects.Container): void {
    const { width, height } = this.scale;
    const horizonY = height * 0.65;

    // Aurora bands (top)
    const aurora = this.add.graphics();
    aurora.fillStyle(0x55ffaa, 0.15);
    aurora.fillRect(0, 30, width, 40);
    aurora.fillStyle(0xaaaaff, 0.12);
    aurora.fillRect(0, 60, width, 30);
    layer.add(aurora);

    // Mountain range (snow-capped)
    const mountains = this.add.graphics();
    mountains.fillStyle(0x445a7a, 1);
    mountains.beginPath();
    mountains.moveTo(0, horizonY);
    const peaks: { x: number; y: number }[] = [];
    let mx = 0;
    while (mx < width) {
      const peakX = mx + 100 + this.rand(80);
      const peakY = horizonY - 80 - this.rand(80);
      peaks.push({ x: peakX, y: peakY });
      mountains.lineTo(peakX, peakY);
      mx = peakX;
    }
    mountains.lineTo(width, horizonY);
    mountains.closePath();
    mountains.fillPath();
    // Snow caps
    const caps = this.add.graphics();
    caps.fillStyle(0xffffff, 1);
    for (const p of peaks) {
      caps.fillTriangle(p.x - 14, p.y + 18, p.x + 14, p.y + 18, p.x, p.y);
    }
    layer.add(mountains);
    layer.add(caps);

    // Frozen ground patches
    const ice = this.add.graphics();
    ice.fillStyle(0xddeeff, 0.5);
    for (let i = 0; i < 6; i++) {
      const ix = this.rand(width);
      const iy = horizonY + 20 + this.rand(height - horizonY - 30);
      ice.fillEllipse(ix, iy, 80 + this.rand(40), 16);
    }
    layer.add(ice);

    // Dead pine silhouettes
    const trees = this.add.graphics();
    trees.fillStyle(0x223344, 1);
    for (let i = 0; i < 5; i++) {
      const tx = width * 0.15 + i * width * 0.18 + this.rand(20);
      this.drawTreeTriangle(trees, tx, horizonY + 10, 70, 22);
    }
    layer.add(trees);
  }

  private drawFortressScenery(layer: Phaser.GameObjects.Container): void {
    const { width, height } = this.scale;
    const horizonY = height * 0.65;

    // Mountain backdrop
    const back = this.add.graphics();
    back.fillStyle(0x3a3a40, 1);
    back.beginPath();
    back.moveTo(0, horizonY);
    back.lineTo(width * 0.3, horizonY - 100);
    back.lineTo(width * 0.55, horizonY - 60);
    back.lineTo(width * 0.8, horizonY - 120);
    back.lineTo(width, horizonY - 40);
    back.lineTo(width, horizonY);
    back.closePath();
    back.fillPath();
    layer.add(back);

    // Castle walls — large rectangle with crenellations
    const wall = this.add.graphics();
    wall.fillStyle(0x5a5a5a, 1);
    const wallX = width * 0.2;
    const wallW = width * 0.6;
    const wallTopY = horizonY - 80;
    const wallH = 120;
    wall.fillRect(wallX, wallTopY, wallW, wallH);
    // Crenellations
    const crenW = 24;
    for (let cx = wallX; cx < wallX + wallW; cx += crenW * 2) {
      wall.fillRect(cx, wallTopY - 16, crenW, 16);
    }
    layer.add(wall);

    // Two flanking towers
    const tower = this.add.graphics();
    tower.fillStyle(0x6a6a6a, 1);
    const tH = 180;
    tower.fillRect(wallX - 30, horizonY - tH + 60, 50, tH - 60);
    tower.fillRect(wallX + wallW - 20, horizonY - tH + 60, 50, tH - 60);
    // Conical roofs
    tower.fillStyle(0x8a3a3a, 1);
    tower.fillTriangle(wallX - 35, horizonY - tH + 60, wallX + 25, horizonY - tH + 60, wallX - 5, horizonY - tH + 10);
    tower.fillTriangle(
      wallX + wallW - 25,
      horizonY - tH + 60,
      wallX + wallW + 35,
      horizonY - tH + 60,
      wallX + wallW + 5,
      horizonY - tH + 10,
    );
    layer.add(tower);

    // Gate
    const gate = this.add.graphics();
    gate.fillStyle(0x2a1f12, 1);
    const gateW = 60;
    const gateH = 80;
    gate.fillRect(wallX + wallW / 2 - gateW / 2, wallTopY + wallH - gateH, gateW, gateH);
    layer.add(gate);

    // Torches on towers (flickering glow approximated with static dots)
    const torches = this.add.graphics();
    torches.fillStyle(0xffaa44, 0.9);
    torches.fillCircle(wallX - 5, horizonY - 80, 5);
    torches.fillCircle(wallX + wallW + 5, horizonY - 80, 5);
    torches.fillStyle(0xffaa44, 0.3);
    torches.fillCircle(wallX - 5, horizonY - 80, 16);
    torches.fillCircle(wallX + wallW + 5, horizonY - 80, 16);
    layer.add(torches);
  }

  private drawHauntedScenery(layer: Phaser.GameObjects.Container): void {
    const { width, height } = this.scale;
    const horizonY = height * 0.65;

    // Crescent moon
    const moon = this.add.graphics();
    moon.fillStyle(0xeeddff, 1);
    moon.fillCircle(width * 0.78, 80, 24);
    moon.fillStyle(0x2a1a3a, 1); // overlap to make crescent (match sky)
    moon.fillCircle(width * 0.78 - 8, 76, 22);
    layer.add(moon);

    // Distant fog rectangles
    const fog = this.add.graphics();
    fog.fillStyle(0x88779a, 0.18);
    fog.fillRect(0, horizonY - 30, width, 80);
    fog.fillStyle(0xa899ba, 0.12);
    fog.fillRect(0, horizonY + 30, width, 60);
    layer.add(fog);

    // Twisted dead trees
    const trees = this.add.graphics();
    trees.fillStyle(0x0a0a14, 1);
    trees.lineStyle(3, 0x0a0a14, 1);
    for (let i = 0; i < 7; i++) {
      const tx = this.rand(width);
      const ty = horizonY + 10;
      const th = 90 + this.rand(40);
      // Trunk
      trees.fillRect(tx - 3, ty - th, 6, th);
      // Crooked branches
      trees.lineBetween(tx, ty - th * 0.7, tx - 18, ty - th * 0.9);
      trees.lineBetween(tx, ty - th * 0.5, tx + 22, ty - th * 0.7);
      trees.lineBetween(tx, ty - th * 0.3, tx - 14, ty - th * 0.5);
    }
    layer.add(trees);

    // Will-o-wisps
    for (let i = 0; i < 4; i++) {
      const wx = this.rand(width);
      const wy = horizonY + 20 + this.rand(80);
      const wisp = this.add.graphics();
      wisp.fillStyle(0x88ffcc, 0.5);
      wisp.fillCircle(wx, wy, 14);
      wisp.fillStyle(0xccffee, 0.95);
      wisp.fillCircle(wx, wy, 4);
      layer.add(wisp);
      // Subtle bob
      this.tweens.add({
        targets: wisp,
        y: { from: 0, to: -8 },
        duration: 1800 + i * 200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Tombstones
    const stones = this.add.graphics();
    stones.fillStyle(0x44444a, 1);
    for (let i = 0; i < 5; i++) {
      const sx = width * (0.1 + i * 0.18) + this.rand(20);
      const sy = height - 30;
      stones.fillRect(sx - 8, sy - 18, 16, 18);
      stones.fillCircle(sx, sy - 18, 8);
    }
    layer.add(stones);
  }

  private drawPlanarScenery(layer: Phaser.GameObjects.Container): void {
    const { width, height } = this.scale;

    // Starfield
    const stars = this.add.graphics();
    for (let i = 0; i < 200; i++) {
      const sx = this.rand(width);
      const sy = this.rand(height);
      const brightness = 0.4 + Math.random() * 0.6;
      const size = Math.random() < 0.1 ? 2 : 1;
      stars.fillStyle(0xffffff, brightness);
      stars.fillCircle(sx, sy, size);
    }
    layer.add(stars);

    // Central nebula glow
    const glow = this.add.graphics();
    glow.fillStyle(0x8866cc, 0.15);
    glow.fillCircle(width / 2, height / 2, 240);
    glow.fillStyle(0xddccaa, 0.08);
    glow.fillCircle(width / 2, height / 2, 360);
    layer.add(glow);

    // Floating geometric shapes (rotating diamonds)
    for (let i = 0; i < 5; i++) {
      const dx = width * (0.2 + i * 0.15);
      const dy = height * (0.3 + Math.sin(i) * 0.2);
      const diamond = this.add.graphics();
      diamond.lineStyle(2, 0xddccaa, 0.8);
      diamond.beginPath();
      diamond.moveTo(0, -14);
      diamond.lineTo(14, 0);
      diamond.lineTo(0, 14);
      diamond.lineTo(-14, 0);
      diamond.closePath();
      diamond.strokePath();
      diamond.setPosition(dx, dy);
      layer.add(diamond);
      this.tweens.add({
        targets: diamond,
        angle: 360,
        duration: 8000 + i * 1000,
        repeat: -1,
        ease: 'Linear',
      });
    }
  }

  private rand(max: number): number {
    return Math.random() * max;
  }

  private drawBackground(theme: ZoneTheme): void {
    const { width, height } = this.scale;
    const horizonY = height * 0.65;

    if (this.skyGradient) this.skyGradient.destroy();
    if (this.groundGradient) this.groundGradient.destroy();

    // Sky band — vertical gradient simulated with stacked strips
    const sky = this.add.graphics();
    const skySteps = 40;
    for (let i = 0; i < skySteps; i++) {
      const t = i / (skySteps - 1);
      const color = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(theme.skyTop),
        Phaser.Display.Color.ValueToColor(theme.skyBottom),
        skySteps,
        i,
      );
      const hex = Phaser.Display.Color.GetColor(color.r, color.g, color.b);
      sky.fillStyle(hex, 1);
      sky.fillRect(0, (horizonY * i) / skySteps, width, horizonY / skySteps + 1);
      void t;
    }
    sky.setDepth(-100);
    this.skyGradient = sky;

    // Ground — vertical gradient below horizon
    const ground = this.add.graphics();
    const groundSteps = 30;
    const groundHeight = height - horizonY;
    for (let i = 0; i < groundSteps; i++) {
      const color = Phaser.Display.Color.Interpolate.ColorWithColor(
        Phaser.Display.Color.ValueToColor(theme.groundTop),
        Phaser.Display.Color.ValueToColor(theme.groundBottom),
        groundSteps,
        i,
      );
      const hex = Phaser.Display.Color.GetColor(color.r, color.g, color.b);
      ground.fillStyle(hex, 1);
      ground.fillRect(
        0,
        horizonY + (groundHeight * i) / groundSteps,
        width,
        groundHeight / groundSteps + 1,
      );
    }
    // Horizon accent line
    ground.fillStyle(theme.accent, 0.4);
    ground.fillRect(0, horizonY - 1, width, 2);
    ground.setDepth(-99);
    this.groundGradient = ground;
  }

  private drawZoneTitle(zone: ZoneDefinition | undefined, theme: ZoneTheme): void {
    if (this.zoneNameText) this.zoneNameText.destroy();
    if (this.zoneAmbientText) this.zoneAmbientText.destroy();

    const { width } = this.scale;
    const nameStr = zone?.name ?? 'Unknown Zone';
    this.zoneNameText = this.add
      .text(width / 2, 60, nameStr, {
        fontFamily: '"IM Fell DW Pica", serif',
        fontSize: '28px',
        color: '#e8d49a',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(-50);

    this.zoneAmbientText = this.add
      .text(width / 2, 90, theme.ambientLabel, {
        fontFamily: '"IM Fell DW Pica", serif',
        fontSize: '14px',
        color: '#a89870',
        stroke: '#000000',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(-50);
  }

  private createParticleTexture(): void {
    if (this.particleTexture) return;
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(3, 3, 3);
    const key = 'particle-dot';
    g.generateTexture(key, 6, 6);
    g.destroy();
    this.particleTexture = key;
  }

  private setupParticles(theme: ZoneTheme): void {
    if (this.particleEmitter) {
      this.particleEmitter.destroy();
      this.particleEmitter = null;
    }
    if (!this.particleTexture) return;
    const { width, height } = this.scale;

    this.particleEmitter = this.add.particles(0, 0, this.particleTexture, {
      x: { min: 0, max: width },
      y: { min: 0, max: height * 0.65 },
      lifespan: 6000,
      speedY: { min: 8, max: 24 },
      speedX: { min: -10, max: 10 },
      scale: { start: 0.6, end: 0.0 },
      alpha: { start: 0.5, end: 0 },
      tint: theme.particle,
      frequency: 250,
      quantity: 1,
    });
    this.particleEmitter.setDepth(-80);
  }

  // ─────────────────────────── Player ───────────────────────────

  private buildPlayer(gameManager: GameManager): void {
    const character = gameManager.characterSystem?.getCharacter();
    if (!character) return;

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height * 0.72;

    const body = this.add.graphics();
    this.drawClassFigure(body, character.classId);
    body.setPosition(cx, cy);
    body.setDepth(10);

    // Hidden — kept for compatibility with PlayerSpriteEls shape
    const icon = this.add
      .text(cx, cy, '', {
        fontFamily: 'sans-serif',
        fontSize: '1px',
        color: '#00000000',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(11);
    icon.setVisible(false);

    const nameLabel = this.add
      .text(cx, cy + 32, character.name, {
        fontFamily: '"IM Fell DW Pica", serif',
        fontSize: '14px',
        color: '#e8e0c8',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(11);

    // HP/MP bars above player
    const barW = 80;
    const barH = 6;
    const barY = cy - 32;
    this.playerHpBar = this.add
      .rectangle(cx, barY, barW, barH, 0x000000, 0.6)
      .setStrokeStyle(1, 0x555555)
      .setDepth(11);
    this.playerHpFill = this.add
      .rectangle(cx - barW / 2, barY, barW, barH, 0xa83232)
      .setOrigin(0, 0.5)
      .setDepth(12);
    this.playerMpBar = this.add
      .rectangle(cx, barY + 8, barW, barH, 0x000000, 0.6)
      .setStrokeStyle(1, 0x555555)
      .setDepth(11);
    this.playerMpFill = this.add
      .rectangle(cx - barW / 2, barY + 8, barW, barH, 0x3258a8)
      .setOrigin(0, 0.5)
      .setDepth(12);

    this.playerSprite = { body, classIcon: icon, nameLabel };
    this.refreshPlayerBars(gameManager);
  }

  private refreshPlayerLabel(gameManager: GameManager): void {
    const character = gameManager.characterSystem?.getCharacter();
    if (!character || !this.playerSprite) return;
    this.playerSprite.nameLabel.setText(`${character.name} L${character.level}`);
  }

  private refreshPlayerBars(gameManager: GameManager): void {
    const character = gameManager.characterSystem?.getCharacter();
    const cs = gameManager.characterSystem;
    if (!character || !cs || !this.playerHpFill || !this.playerMpFill) return;
    const maxHP = cs.getMaxHP() || 1;
    const maxMP = cs.getMaxMP() || 1;
    const barW = 80;
    this.playerHpFill.width = barW * Math.max(0, Math.min(1, character.currentHP / maxHP));
    this.playerMpFill.width = barW * Math.max(0, Math.min(1, character.currentMP / maxMP));
    if (this.playerSprite) {
      this.playerSprite.nameLabel.setText(`${character.name} L${character.level}`);
    }
  }

  private colorForClass(classId: string): number {
    switch (classId) {
      case 'warrior':
        return 0xaa3333;
      case 'magician':
        return 0x4477cc;
      case 'druid':
        return 0x55aa44;
      default:
        return 0x888888;
    }
  }

  // ─────────────────────────── Procedural class figures ───────────────────────────

  private drawClassFigure(g: Phaser.GameObjects.Graphics, classId: string): void {
    g.clear();
    switch (classId) {
      case 'warrior':
        this.drawWarrior(g);
        break;
      case 'magician':
        this.drawMagician(g);
        break;
      case 'druid':
        this.drawDruid(g);
        break;
      default:
        this.drawHumanoid(g, 0x888888);
    }
  }

  private drawWarrior(g: Phaser.GameObjects.Graphics): void {
    // Shadow
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(0, 26, 30, 6);
    // Boots
    g.fillStyle(0x3a2a16, 1);
    g.fillRect(-8, 20, 6, 8);
    g.fillRect(2, 20, 6, 8);
    // Legs
    g.fillStyle(0x5a4030, 1);
    g.fillRect(-7, 6, 6, 16);
    g.fillRect(1, 6, 6, 16);
    // Breastplate
    g.fillStyle(0x8a8a92, 1);
    g.fillRect(-11, -10, 22, 18);
    g.lineStyle(1, 0xc0c0c8, 0.8);
    g.lineBetween(0, -10, 0, 8); // center seam
    g.strokeRect(-11, -10, 22, 18);
    // Shoulder pauldrons
    g.fillStyle(0xa83232, 1);
    g.fillCircle(-12, -6, 6);
    g.fillCircle(12, -6, 6);
    // Belt
    g.fillStyle(0x2a1a0a, 1);
    g.fillRect(-11, 5, 22, 4);
    // Head with helmet
    g.fillStyle(0xddb88a, 1); // face
    g.fillCircle(0, -16, 7);
    g.fillStyle(0x7a7a82, 1); // helmet
    g.beginPath();
    g.moveTo(-8, -16);
    g.lineTo(-8, -22);
    g.lineTo(8, -22);
    g.lineTo(8, -16);
    g.lineTo(6, -14);
    g.lineTo(-6, -14);
    g.closePath();
    g.fillPath();
    // Helmet plume
    g.fillStyle(0xa83232, 1);
    g.fillTriangle(-3, -22, 3, -22, 0, -30);
    // Sword (right hand)
    g.fillStyle(0xb0b0b8, 1);
    g.fillRect(13, -14, 3, 26); // blade
    g.fillStyle(0x6a4a1a, 1);
    g.fillRect(11, 12, 7, 3); // crossguard
    g.fillRect(13, 15, 3, 4); // grip
    // Shield (left side)
    g.fillStyle(0x5a3a3a, 1);
    g.fillTriangle(-14, -8, -22, 4, -14, 14);
    g.fillStyle(0xa83232, 1);
    g.fillTriangle(-15, -6, -20, 4, -15, 12);
  }

  private drawMagician(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(0, 26, 30, 6);
    // Robe (long triangle)
    g.fillStyle(0x2a3f7a, 1);
    g.beginPath();
    g.moveTo(-6, -8);
    g.lineTo(6, -8);
    g.lineTo(16, 24);
    g.lineTo(-16, 24);
    g.closePath();
    g.fillPath();
    // Robe sash (gold)
    g.fillStyle(0xddaa33, 1);
    g.fillTriangle(-8, -8, -10, -2, 0, 10);
    g.fillTriangle(8, -8, 10, -2, 0, 10);
    // Inner robe trim
    g.lineStyle(1, 0x4477cc, 0.8);
    g.strokeTriangle(-6, -8, 6, -8, 0, 8);
    // Face
    g.fillStyle(0xddb88a, 1);
    g.fillCircle(0, -16, 6);
    // Hood
    g.fillStyle(0x2a3f7a, 1);
    g.beginPath();
    g.moveTo(-8, -10);
    g.lineTo(-8, -18);
    g.lineTo(-5, -23);
    g.lineTo(5, -23);
    g.lineTo(8, -18);
    g.lineTo(8, -10);
    g.lineTo(6, -12);
    g.lineTo(-6, -12);
    g.closePath();
    g.fillPath();
    // Tiny star on hood
    g.fillStyle(0xffeb99, 1);
    g.fillCircle(0, -20, 1.5);
    // Staff
    g.fillStyle(0x6a4a1a, 1);
    g.fillRect(14, -22, 3, 44);
    // Staff orb
    g.fillStyle(0x66aaff, 0.6);
    g.fillCircle(15.5, -24, 9);
    g.fillStyle(0xccddff, 0.95);
    g.fillCircle(15.5, -24, 4);
  }

  private drawDruid(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(0, 26, 30, 6);
    // Robe (earthy green)
    g.fillStyle(0x3a5a2a, 1);
    g.beginPath();
    g.moveTo(-6, -8);
    g.lineTo(6, -8);
    g.lineTo(14, 24);
    g.lineTo(-14, 24);
    g.closePath();
    g.fillPath();
    // Leaf cloak hem
    g.fillStyle(0x4a7a32, 1);
    for (let lx = -14; lx < 14; lx += 4) {
      g.fillTriangle(lx, 24, lx + 3, 24, lx + 1.5, 28);
    }
    // Rope belt
    g.fillStyle(0x6a4a2a, 1);
    g.fillRect(-7, 6, 14, 2);
    // Face
    g.fillStyle(0xddb88a, 1);
    g.fillCircle(0, -16, 6);
    // Hood with leaf trim
    g.fillStyle(0x3a5a2a, 1);
    g.beginPath();
    g.moveTo(-8, -10);
    g.lineTo(-8, -19);
    g.lineTo(0, -24);
    g.lineTo(8, -19);
    g.lineTo(8, -10);
    g.lineTo(6, -12);
    g.lineTo(-6, -12);
    g.closePath();
    g.fillPath();
    // Antler-like sprouts
    g.lineStyle(2, 0x3a2a14, 1);
    g.lineBetween(-3, -22, -7, -28);
    g.lineBetween(-7, -28, -9, -32);
    g.lineBetween(3, -22, 7, -28);
    g.lineBetween(7, -28, 9, -32);
    // Wooden staff with leaves
    g.fillStyle(0x5a3a14, 1);
    g.fillRect(13, -20, 3, 42);
    g.fillStyle(0x66aa44, 1);
    g.fillTriangle(13, -22, 22, -25, 17, -16);
    g.fillTriangle(16, -20, 12, -28, 9, -22);
    // Glowing seed at top
    g.fillStyle(0xddff88, 0.7);
    g.fillCircle(14.5, -22, 5);
    g.fillStyle(0xffffaa, 1);
    g.fillCircle(14.5, -22, 2);
  }

  private drawHumanoid(g: Phaser.GameObjects.Graphics, color: number): void {
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(0, 26, 30, 6);
    g.fillStyle(color, 1);
    g.fillCircle(0, -14, 8);
    g.fillRect(-9, -6, 18, 22);
  }

  // ─────────────────────────── Mobs ───────────────────────────

  private refreshMobs(gameManager: GameManager): void {
    const activeMobs = gameManager.worldSystem?.getActiveMobs() ?? [];
    const seen = new Set<string>();
    for (let i = 0; i < activeMobs.length; i++) {
      const mob = activeMobs[i]!;
      seen.add(mob.id);
      if (!this.mobSprites.has(mob.id)) {
        this.addMobSprite(gameManager, mob, i);
      } else {
        this.updateMobSprite(gameManager, mob);
      }
    }
    for (const id of [...this.mobSprites.keys()]) {
      if (!seen.has(id)) this.removeMob(id);
    }
  }

  private addMobSprite(gameManager: GameManager, mob: MobInstance, index: number): void {
    const def = gameManager.dataManager.getMob(mob.mobDefId);
    const { width, height } = this.scale;
    // Use the mob's stable spawn position so respawns land in distinct spots.
    // WorldSystem.generateSpawnPosition produces x in [100, 1180], y in [200, 620]
    // (assuming a 1280x720 world). Normalize to current screen and constrain to
    // the mid-ground band (above the player at ~72% height).
    const SOURCE_W = 1280;
    const SOURCE_H = 720;
    const baseX = Phaser.Math.Clamp(
      (mob.position?.x ?? 200 + this.rand(800)) / SOURCE_W * width,
      width * 0.1,
      width * 0.9,
    );
    const normalizedY = (mob.position?.y ?? 200 + this.rand(400)) / SOURCE_H;
    // Map [0..1] → [0.42..0.62] of screen height, keeping mobs above the player.
    const baseY = height * (0.42 + normalizedY * 0.20);
    void index;

    const conColor = this.conColorForLevel(
      def?.level ?? 1,
      gameManager.characterSystem?.getCurrentLevel() ?? 1,
    );

    const body = this.add.graphics();
    this.drawMobFigure(body, mob.mobDefId, conColor);
    body.setPosition(baseX, baseY);
    body.setDepth(5);

    // Target ring (hidden until this mob is targeted)
    const targetRing = this.add.graphics();
    this.drawTargetRing(targetRing);
    targetRing.setPosition(baseX, baseY);
    targetRing.setDepth(4);
    targetRing.setVisible(false);

    // Make mob body clickable for click-to-target / engage
    body.setInteractive(
      new Phaser.Geom.Circle(0, 0, 22),
      Phaser.Geom.Circle.Contains,
    );
    body.on('pointerdown', () => {
      gameManager.combatEngine?.setTarget(mob.id);
    });

    const nameLabel = this.add
      .text(baseX, baseY - 26, `${def?.name ?? mob.mobDefId} L${def?.level ?? '?'}`, {
        fontFamily: '"IM Fell DW Pica", serif',
        fontSize: '11px',
        color: '#e8d49a',
        stroke: '#000000',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(6);

    const hpBarBg = this.add
      .rectangle(baseX, baseY - 14, 36, 4, 0x000000, 0.6)
      .setStrokeStyle(1, 0x444444)
      .setDepth(6);
    const hpBarFill = this.add
      .rectangle(baseX - 18, baseY - 14, 36, 4, 0xa83232)
      .setOrigin(0, 0.5)
      .setDepth(7);
    hpBarFill.width = 36 * (mob.currentHP / Math.max(1, mob.maxHP));

    this.mobSprites.set(mob.id, {
      body,
      nameLabel,
      hpBarBg,
      hpBarFill,
      baseX,
      baseY,
      bobPhase: Math.random() * Math.PI * 2,
      targetRing,
    });

    // If this mob is already the current target, light up the ring
    const currentTargetId = (
      gameManager.gameState.combat as { targetMobInstanceId?: string | null }
    ).targetMobInstanceId;
    if (currentTargetId === mob.id) {
      this.applyTargetHighlight(mob.id);
    }
  }

  private drawTargetRing(g: Phaser.GameObjects.Graphics): void {
    g.clear();
    // Outer glow
    g.lineStyle(3, 0xffeb99, 0.6);
    g.strokeCircle(0, 0, 26);
    // Inner solid ring
    g.lineStyle(2, 0xffffff, 0.95);
    g.strokeCircle(0, 0, 22);
    // Reticle ticks (N/S/E/W)
    g.lineStyle(2, 0xffeb99, 0.9);
    g.lineBetween(0, -30, 0, -24);
    g.lineBetween(0, 24, 0, 30);
    g.lineBetween(-30, 0, -24, 0);
    g.lineBetween(24, 0, 30, 0);
  }

  private applyTargetHighlight(mobInstanceId: string | null): void {
    for (const [id, sprite] of this.mobSprites.entries()) {
      const isTarget = id === mobInstanceId;
      sprite.targetRing.setVisible(isTarget);
      if (isTarget) {
        sprite.targetRing.setAlpha(0);
        this.tweens.killTweensOf(sprite.targetRing);
        this.tweens.add({
          targets: sprite.targetRing,
          alpha: { from: 0, to: 1 },
          duration: 150,
        });
      }
    }
  }

  private updateMobSprite(gameManager: GameManager, mob: MobInstance): void {
    const sprite = this.mobSprites.get(mob.id);
    if (!sprite) return;
    sprite.hpBarFill.width = 36 * Math.max(0, Math.min(1, mob.currentHP / Math.max(1, mob.maxHP)));
    void gameManager;
  }

  private removeMob(id: string): void {
    const s = this.mobSprites.get(id);
    if (!s) return;
    s.body.destroy();
    s.nameLabel.destroy();
    s.hpBarBg.destroy();
    s.hpBarFill.destroy();
    s.targetRing.destroy();
    this.mobSprites.delete(id);
  }

  private clearAllMobs(): void {
    for (const id of [...this.mobSprites.keys()]) this.removeMob(id);
  }

  private flashMobHit(targetId: string, damage: number): void {
    const sprite = this.mobSprites.get(targetId);
    if (!sprite) return;
    // Brief tint flash
    this.tweens.add({
      targets: sprite.body,
      alpha: { from: 0.4, to: 1 },
      duration: 200,
      yoyo: false,
    });
    // Floating damage number
    const text = this.add
      .text(sprite.baseX, sprite.baseY - 30, String(damage), {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffdd44',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: text,
      y: text.y - 40,
      alpha: 0,
      duration: 900,
      onComplete: () => text.destroy(),
    });
  }

  // ─────────────────────────── Procedural mob figures ───────────────────────────

  private drawMobFigure(g: Phaser.GameObjects.Graphics, mobId: string, conColor: number): void {
    g.clear();
    // Drop shadow first
    g.fillStyle(0x000000, 0.4);
    g.fillEllipse(0, 22, 28, 6);

    switch (mobId) {
      case 'fire_beetle':
        this.drawBeetle(g, 0xa83b1a);
        break;
      case 'decaying_skeleton':
        this.drawSkeleton(g, 0xddddcc);
        break;
      case 'lich_apprentice':
        this.drawSkeleton(g, 0x9988aa, true);
        break;
      case 'young_grizzly':
        this.drawBear(g, 0x5a3a1a);
        break;
      case 'ice_bear':
        this.drawBear(g, 0xc8d8e8);
        break;
      case 'snow_wolf':
        this.drawWolf(g, 0xddddee);
        break;
      case 'shadow_wolf':
        this.drawWolf(g, 0x2a2a3a);
        break;
      case 'gnoll_pup':
        this.drawGnoll(g, 0x8a6a3a, 'pup');
        break;
      case 'gnoll_warrior':
        this.drawGnoll(g, 0x6a4a22, 'warrior');
        break;
      case 'gnoll_shaman':
        this.drawGnoll(g, 0x5a3a52, 'shaman');
        break;
      case 'frost_goblin':
        this.drawGoblin(g, 0x66aaaa);
        break;
      case 'bandit_thug':
        this.drawBandit(g, 0x7a5a3a, 'thug');
        break;
      case 'bandit_archer':
        this.drawBandit(g, 0x5a7a3a, 'archer');
        break;
      case 'hill_giant':
        this.drawGiant(g, 0x8a7a5a);
        break;
      case 'fallen_knight':
        this.drawKnight(g, 0x5a5a6a);
        break;
      default:
        this.drawBlob(g, 0x888888);
    }

    // Con-color aura (subtle ring underneath)
    g.lineStyle(2, conColor, 0.45);
    g.strokeCircle(0, 0, 20);
  }

  private drawBeetle(g: Phaser.GameObjects.Graphics, color: number): void {
    // Carapace
    g.fillStyle(color, 1);
    g.fillEllipse(0, 4, 30, 18);
    // Center seam
    g.lineStyle(1, 0x661a0a, 1);
    g.lineBetween(0, -4, 0, 14);
    // Head
    g.fillStyle(0x4a1a0a, 1);
    g.fillCircle(0, -8, 7);
    // Mandibles
    g.lineStyle(2, 0x661a0a, 1);
    g.lineBetween(-3, -13, -8, -18);
    g.lineBetween(3, -13, 8, -18);
    // Eyes (glowing)
    g.fillStyle(0xffaa44, 1);
    g.fillCircle(-3, -8, 1.5);
    g.fillCircle(3, -8, 1.5);
    // Legs
    g.lineStyle(2, 0x2a0a04, 1);
    g.lineBetween(-12, 6, -18, 12);
    g.lineBetween(-12, 0, -18, 0);
    g.lineBetween(12, 6, 18, 12);
    g.lineBetween(12, 0, 18, 0);
  }

  private drawSkeleton(g: Phaser.GameObjects.Graphics, color: number, lich = false): void {
    // Spine + ribs
    g.fillStyle(color, 1);
    g.fillRect(-1, -4, 2, 16);
    g.lineStyle(2, color, 1);
    for (let i = 0; i < 3; i++) {
      const y = -2 + i * 5;
      g.lineBetween(-7, y, 7, y);
    }
    // Pelvis
    g.fillStyle(color, 1);
    g.fillRect(-6, 12, 12, 4);
    // Legs
    g.fillRect(-5, 16, 2, 10);
    g.fillRect(3, 16, 2, 10);
    // Arms
    g.lineStyle(2, color, 1);
    g.lineBetween(-7, -2, -12, 8);
    g.lineBetween(7, -2, 12, 8);
    // Skull
    g.fillStyle(color, 1);
    g.fillCircle(0, -14, 8);
    // Eye sockets
    g.fillStyle(0x000000, 1);
    g.fillCircle(-3, -15, 2);
    g.fillCircle(3, -15, 2);
    // Nasal cavity
    g.fillTriangle(0, -12, -1, -9, 1, -9);
    // Lich glow
    if (lich) {
      g.fillStyle(0x66ff66, 0.8);
      g.fillCircle(-3, -15, 1);
      g.fillCircle(3, -15, 1);
      // Hood
      g.fillStyle(0x3a2a4a, 0.9);
      g.beginPath();
      g.moveTo(-10, -10);
      g.lineTo(-10, -20);
      g.lineTo(0, -26);
      g.lineTo(10, -20);
      g.lineTo(10, -10);
      g.lineTo(7, -12);
      g.lineTo(-7, -12);
      g.closePath();
      g.fillPath();
      // Re-draw skull face overlap
      g.fillStyle(color, 1);
      g.fillCircle(0, -14, 6);
      g.fillStyle(0x66ff66, 0.95);
      g.fillCircle(-2, -15, 1.5);
      g.fillCircle(2, -15, 1.5);
    }
  }

  private drawBear(g: Phaser.GameObjects.Graphics, color: number): void {
    // Body
    g.fillStyle(color, 1);
    g.fillEllipse(0, 6, 34, 24);
    // Head
    g.fillCircle(0, -10, 11);
    // Snout
    g.fillStyle(this.darker(color, 0.7), 1);
    g.fillEllipse(0, -6, 8, 6);
    // Nose
    g.fillStyle(0x000000, 1);
    g.fillCircle(0, -7, 2);
    // Ears
    g.fillStyle(color, 1);
    g.fillCircle(-7, -16, 4);
    g.fillCircle(7, -16, 4);
    g.fillStyle(this.darker(color, 0.5), 1);
    g.fillCircle(-7, -16, 2);
    g.fillCircle(7, -16, 2);
    // Eyes
    g.fillStyle(0x000000, 1);
    g.fillCircle(-4, -11, 1.5);
    g.fillCircle(4, -11, 1.5);
    // Legs
    g.fillStyle(color, 1);
    g.fillRect(-12, 14, 6, 8);
    g.fillRect(6, 14, 6, 8);
    // Claws
    g.fillStyle(0xeeeeee, 1);
    g.fillRect(-12, 20, 1, 2);
    g.fillRect(-10, 20, 1, 2);
    g.fillRect(-8, 20, 1, 2);
    g.fillRect(7, 20, 1, 2);
    g.fillRect(9, 20, 1, 2);
    g.fillRect(11, 20, 1, 2);
  }

  private drawWolf(g: Phaser.GameObjects.Graphics, color: number): void {
    // Body
    g.fillStyle(color, 1);
    g.fillEllipse(2, 6, 32, 18);
    // Head
    g.fillCircle(-12, -2, 9);
    // Snout
    g.fillTriangle(-22, 0, -12, -4, -12, 4);
    // Ears (pointy)
    g.fillTriangle(-16, -10, -12, -12, -10, -6);
    g.fillTriangle(-8, -12, -6, -10, -8, -4);
    // Eye
    g.fillStyle(0xffcc33, 1);
    g.fillCircle(-12, -3, 1.5);
    g.fillStyle(0x000000, 1);
    g.fillCircle(-12, -3, 0.8);
    // Tail
    g.fillStyle(color, 1);
    g.fillTriangle(16, -2, 22, -6, 18, 6);
    // Legs
    g.fillRect(-6, 14, 3, 8);
    g.fillRect(2, 14, 3, 8);
    g.fillRect(10, 14, 3, 8);
    g.fillRect(-12, 14, 3, 8);
  }

  private drawGnoll(g: Phaser.GameObjects.Graphics, color: number, variant: string): void {
    // Body (humanoid stance)
    g.fillStyle(color, 1);
    g.fillRect(-8, -4, 16, 18);
    // Head (canine)
    g.fillCircle(0, -14, 8);
    // Muzzle
    g.fillStyle(this.darker(color, 0.7), 1);
    g.fillTriangle(-2, -12, 8, -10, -2, -8);
    // Ears
    g.fillStyle(color, 1);
    g.fillTriangle(-7, -22, -3, -18, -4, -14);
    g.fillTriangle(3, -18, 7, -22, 4, -14);
    // Eye
    g.fillStyle(0xffaa33, 1);
    g.fillCircle(-2, -14, 1.5);
    // Legs
    g.fillRect(-7, 12, 5, 12);
    g.fillRect(2, 12, 5, 12);

    // Variant accessories
    if (variant === 'warrior') {
      // Spiked club
      g.fillStyle(0x4a2a14, 1);
      g.fillRect(10, -8, 3, 24);
      g.fillStyle(0x6a4a24, 1);
      g.fillCircle(11.5, -10, 5);
      g.fillStyle(0x888888, 1);
      for (const a of [-0.7, 0, 0.7]) {
        g.fillTriangle(
          11.5 + Math.cos(a) * 5,
          -10 + Math.sin(a) * 5,
          11.5 + Math.cos(a) * 9,
          -10 + Math.sin(a) * 9,
          11.5 + Math.cos(a + 0.5) * 5,
          -10 + Math.sin(a + 0.5) * 5,
        );
      }
    } else if (variant === 'shaman') {
      // Staff with feather
      g.fillStyle(0x4a2a14, 1);
      g.fillRect(10, -22, 2, 38);
      g.fillStyle(0xddccaa, 1);
      g.fillTriangle(11, -26, 8, -20, 14, -20);
      // Skull totem on staff
      g.fillStyle(0xddddcc, 1);
      g.fillCircle(11, -16, 3);
      g.fillStyle(0x000000, 1);
      g.fillCircle(10, -16, 0.8);
      g.fillCircle(12, -16, 0.8);
    } else {
      // pup — small, no weapon
    }
  }

  private drawGoblin(g: Phaser.GameObjects.Graphics, color: number): void {
    // Body
    g.fillStyle(color, 1);
    g.fillRect(-6, -2, 12, 14);
    // Head (large)
    g.fillCircle(0, -12, 9);
    // Long ears
    g.fillTriangle(-14, -10, -8, -16, -8, -8);
    g.fillTriangle(14, -10, 8, -16, 8, -8);
    // Eyes
    g.fillStyle(0xff4444, 1);
    g.fillCircle(-3, -13, 1.5);
    g.fillCircle(3, -13, 1.5);
    // Mouth (toothy)
    g.lineStyle(1, 0x000000, 1);
    g.lineBetween(-3, -8, 3, -8);
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(-2, -8, -1, -6, 0, -8);
    g.fillTriangle(1, -8, 2, -6, 3, -8);
    // Legs
    g.fillStyle(color, 1);
    g.fillRect(-5, 10, 4, 10);
    g.fillRect(1, 10, 4, 10);
    // Dagger
    g.fillStyle(0xbbbbbb, 1);
    g.fillRect(8, -2, 2, 10);
    g.fillStyle(0x6a4a14, 1);
    g.fillRect(7, 8, 4, 2);
  }

  private drawBandit(g: Phaser.GameObjects.Graphics, color: number, variant: string): void {
    // Body (tunic)
    g.fillStyle(color, 1);
    g.fillRect(-8, -4, 16, 18);
    // Belt
    g.fillStyle(0x2a1a0a, 1);
    g.fillRect(-8, 10, 16, 3);
    // Head
    g.fillStyle(0xddb88a, 1);
    g.fillCircle(0, -12, 7);
    // Bandana / hood
    g.fillStyle(0x4a3a2a, 1);
    g.beginPath();
    g.moveTo(-8, -10);
    g.lineTo(-7, -16);
    g.lineTo(7, -16);
    g.lineTo(8, -10);
    g.lineTo(6, -12);
    g.lineTo(-6, -12);
    g.closePath();
    g.fillPath();
    // Mask strip across eyes
    g.fillStyle(0x000000, 0.85);
    g.fillRect(-7, -13, 14, 3);
    // Legs
    g.fillStyle(0x3a2a14, 1);
    g.fillRect(-7, 13, 5, 10);
    g.fillRect(2, 13, 5, 10);

    if (variant === 'archer') {
      // Bow
      g.lineStyle(2, 0x6a4a14, 1);
      g.beginPath();
      g.arc(13, 0, 14, -1.0, 1.0, false);
      g.strokePath();
      // String
      g.lineStyle(1, 0xeeeeee, 1);
      g.lineBetween(20, -10, 20, 10);
      // Arrow
      g.fillStyle(0x8a8a8a, 1);
      g.fillRect(13, -1, 12, 2);
      g.fillTriangle(25, -3, 25, 3, 30, 0);
    } else {
      // Curved dagger
      g.fillStyle(0xbbbbbb, 1);
      g.fillTriangle(12, -2, 18, 0, 12, 4);
      g.fillStyle(0x4a2a14, 1);
      g.fillRect(10, 0, 4, 4);
    }
  }

  private drawGiant(g: Phaser.GameObjects.Graphics, color: number): void {
    // Tall stance
    g.fillStyle(color, 1);
    g.fillRect(-13, -2, 26, 26);
    // Head (small relative to body)
    g.fillCircle(0, -12, 8);
    // Eyes (small, deep-set)
    g.fillStyle(0x000000, 1);
    g.fillCircle(-3, -12, 1.5);
    g.fillCircle(3, -12, 1.5);
    // Brow
    g.lineStyle(2, this.darker(color, 0.5), 1);
    g.lineBetween(-6, -16, -1, -15);
    g.lineBetween(1, -15, 6, -16);
    // Legs
    g.fillStyle(color, 1);
    g.fillRect(-10, 22, 7, 8);
    g.fillRect(3, 22, 7, 8);
    // Club
    g.fillStyle(0x4a2a14, 1);
    g.fillRect(15, -12, 4, 32);
    g.fillStyle(0x6a4a24, 1);
    g.fillEllipse(17, -16, 14, 12);
  }

  private drawKnight(g: Phaser.GameObjects.Graphics, color: number): void {
    // Heavier armor
    g.fillStyle(color, 1);
    g.fillRect(-11, -4, 22, 20);
    // Highlights
    g.lineStyle(1, 0x888888, 0.9);
    g.strokeRect(-11, -4, 22, 20);
    g.lineBetween(0, -4, 0, 16);
    // Pauldrons
    g.fillStyle(this.darker(color, 0.7), 1);
    g.fillCircle(-12, -2, 6);
    g.fillCircle(12, -2, 6);
    // Helmet with visor slit
    g.fillStyle(0x4a4a5a, 1);
    g.fillRect(-7, -22, 14, 14);
    g.fillStyle(0x88aaff, 0.6); // glowing slit (undead)
    g.fillRect(-5, -16, 10, 2);
    // Legs
    g.fillStyle(this.darker(color, 0.8), 1);
    g.fillRect(-9, 16, 7, 10);
    g.fillRect(2, 16, 7, 10);
    // Two-handed sword (vertical)
    g.fillStyle(0xcccccc, 1);
    g.fillRect(13, -22, 3, 36);
    g.fillStyle(0x6a4a14, 1);
    g.fillRect(11, 14, 7, 3);
    g.fillRect(13, 17, 3, 6);
  }

  private drawBlob(g: Phaser.GameObjects.Graphics, color: number): void {
    g.fillStyle(color, 1);
    g.fillCircle(0, 0, 14);
  }

  private darker(color: number, factor: number): number {
    const r = ((color >> 16) & 0xff) * factor;
    const g = ((color >> 8) & 0xff) * factor;
    const b = (color & 0xff) * factor;
    return (Math.floor(r) << 16) | (Math.floor(g) << 8) | Math.floor(b);
  }

  private conColorForLevel(mobLevel: number, playerLevel: number): number {
    const diff = mobLevel - playerLevel;
    if (diff <= -6) return 0x88ff88;       // green
    if (diff <= -3) return 0x88ccff;       // light blue
    if (diff <= -1) return 0x6688ff;       // blue
    if (diff === 0 || diff === 1) return 0xffffff; // white
    if (diff <= 3) return 0xffcc44;        // yellow
    return 0xff4444;                       // red
  }

  // ─────────────────────────── Tick ───────────────────────────

  private tick(dt: number, gameManager: GameManager): void {
    const t = this.time.now / 1000;
    for (const sprite of this.mobSprites.values()) {
      const bob = Math.sin(t * 1.4 + sprite.bobPhase) * 4;
      sprite.body.setY(sprite.baseY + bob);
      sprite.nameLabel.setY(sprite.baseY - 26 + bob);
      sprite.hpBarBg.setY(sprite.baseY - 14 + bob);
      sprite.hpBarFill.setY(sprite.baseY - 14 + bob);
    }
    void dt;
    void gameManager;
  }
}
