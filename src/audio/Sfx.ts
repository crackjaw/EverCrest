import type { EventBus } from '@/core/EventBus';
import { GameEvent } from '@/core/GameEvents';
import type { GameState } from '@/core/GameState';
import { Logger } from '@/utils/Logger';

/**
 * Procedural sound effects using Web Audio API oscillators. No asset files;
 * each effect is synthesized at play time. Volume tracks
 * gameState.settings.audio.{sfxVolume, masterMute}.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private unsubs: (() => void)[] = [];

  constructor(
    private readonly eventBus: EventBus,
    private readonly state: GameState,
  ) {}

  start(): void {
    // Lazy: AudioContext requires a user gesture; we don't create it until first event
    this.unsubs.push(
      this.eventBus.on(GameEvent.COMBAT_HIT, (p) => this.thump(p.attackerId === 'player')),
      this.eventBus.on(GameEvent.COMBAT_MISS, () => this.whoosh()),
      this.eventBus.on(GameEvent.DAMAGE_DEALT, (p) => {
        if (p.source === 'spell') this.zap();
      }),
      this.eventBus.on(GameEvent.SPELL_CAST_COMPLETED, () => this.zap()),
      this.eventBus.on(GameEvent.COMBAT_MOB_DIED, () => this.chime()),
      this.eventBus.on(GameEvent.LEVEL_UP, () => this.fanfare()),
      this.eventBus.on(GameEvent.ITEM_LOOTED, () => this.clink()),
      this.eventBus.on(GameEvent.COMBAT_PLAYER_DIED, () => this.death()),
      this.eventBus.on(GameEvent.AP_GAINED, () => this.softPing()),
      this.eventBus.on(GameEvent.AUTOMATION_ABILITY_PURCHASED, () => this.fanfare()),
      this.eventBus.on(GameEvent.PRESTIGE_ASCENDED, () => this.ascensionTone()),
    );
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
      this.master = null;
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const Ctor = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyVolume();
    } catch (err) {
      Logger.debug('audio_context_unavailable', { error: String(err) });
      this.ctx = null;
    }
    return this.ctx;
  }

  applyVolume(): void {
    if (!this.master || !this.ctx) return;
    const s = this.state.settings.audio;
    const v = s.masterMute ? 0 : Math.max(0, Math.min(1, s.sfxVolume));
    this.master.gain.setValueAtTime(v, this.ctx.currentTime);
  }

  private now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private blip(opts: {
    freq: number;
    type?: OscillatorType;
    duration: number;
    attack?: number;
    release?: number;
    peak?: number;
    sweepTo?: number;
  }): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    this.applyVolume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, this.now());
    if (opts.sweepTo != null) {
      osc.frequency.linearRampToValueAtTime(opts.sweepTo, this.now() + opts.duration);
    }
    const peak = opts.peak ?? 0.4;
    const attack = opts.attack ?? 0.005;
    const release = opts.release ?? 0.08;
    gain.gain.setValueAtTime(0, this.now());
    gain.gain.linearRampToValueAtTime(peak, this.now() + attack);
    gain.gain.linearRampToValueAtTime(0, this.now() + opts.duration + release);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    osc.stop(this.now() + opts.duration + release + 0.02);
  }

  private noise(opts: { duration: number; peak?: number; lowpass?: number }): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    this.applyVolume();
    const bufferSize = Math.floor(ctx.sampleRate * (opts.duration + 0.05));
    const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    const peak = opts.peak ?? 0.25;
    gain.gain.setValueAtTime(peak, this.now());
    gain.gain.linearRampToValueAtTime(0, this.now() + opts.duration);
    if (opts.lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(opts.lowpass, this.now());
      src.connect(filter);
      filter.connect(gain);
    } else {
      src.connect(gain);
    }
    gain.connect(this.master);
    src.start();
    src.stop(this.now() + opts.duration + 0.05);
  }

  // ─────────────────────────── Effects ───────────────────────────

  private thump(playerSwing: boolean): void {
    // Sword thud — short low blip + noise burst
    this.blip({
      freq: playerSwing ? 140 : 90,
      type: 'square',
      duration: 0.05,
      peak: 0.35,
      sweepTo: playerSwing ? 70 : 50,
    });
    this.noise({ duration: 0.04, peak: 0.18, lowpass: 800 });
  }

  private whoosh(): void {
    this.noise({ duration: 0.12, peak: 0.12, lowpass: 1800 });
  }

  private zap(): void {
    this.blip({ freq: 880, type: 'sawtooth', duration: 0.12, peak: 0.25, sweepTo: 1760 });
  }

  private chime(): void {
    this.blip({ freq: 660, type: 'sine', duration: 0.12, peak: 0.3 });
    setTimeout(() => this.blip({ freq: 990, type: 'sine', duration: 0.18, peak: 0.3 }), 80);
  }

  private fanfare(): void {
    const notes = [523, 659, 784, 1047]; // C5 E5 G5 C6
    notes.forEach((f, i) => {
      setTimeout(() => this.blip({ freq: f, type: 'triangle', duration: 0.14, peak: 0.3 }), i * 90);
    });
  }

  private clink(): void {
    this.blip({ freq: 1200, type: 'sine', duration: 0.04, peak: 0.2 });
    setTimeout(() => this.blip({ freq: 900, type: 'sine', duration: 0.04, peak: 0.18 }), 30);
  }

  private death(): void {
    this.blip({ freq: 220, type: 'sawtooth', duration: 0.6, peak: 0.35, sweepTo: 70 });
  }

  private softPing(): void {
    this.blip({ freq: 1568, type: 'sine', duration: 0.04, peak: 0.08 });
  }

  private ascensionTone(): void {
    [392, 523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.blip({ freq: f, type: 'sine', duration: 0.4, peak: 0.25 }), i * 180);
    });
  }
}
