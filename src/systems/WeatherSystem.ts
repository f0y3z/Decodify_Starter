import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import type { WeatherMode, WeatherSchedule } from '@/types';

/**
 * Pure weather state machine (Phaser-free, unit-testable) supporting:
 * - `clear` -> 2s `gathering` telegraph -> `cloudy` -> `clear`
 * - `locked_clear` override for Thunder God's Sky-Seal Mandate
 */
export class WeatherCycle {
  mode: WeatherMode;
  elapsedMs = 0;
  lockedRemainingMs = 0;
  readonly gatheringMs: number;

  constructor(readonly schedule: WeatherSchedule) {
    this.mode = schedule.startMode;
    this.gatheringMs = schedule.gatheringMs ?? 2000;
  }

  get isCloudy(): boolean {
    return this.mode === 'cloudy' && this.lockedRemainingMs <= 0;
  }

  get isGathering(): boolean {
    return this.mode === 'gathering' && this.lockedRemainingMs <= 0;
  }

  get isLockedClear(): boolean {
    return this.lockedRemainingMs > 0;
  }

  get currentDurationMs(): number {
    if (this.lockedRemainingMs > 0) return this.lockedRemainingMs;
    if (this.mode === 'cloudy') return this.schedule.cloudyMs;
    if (this.mode === 'gathering') return this.gatheringMs;
    return Math.max(500, this.schedule.clearMs - this.gatheringMs);
  }

  get remainingMs(): number {
    if (this.lockedRemainingMs > 0) return this.lockedRemainingMs;
    return Math.max(0, this.currentDurationMs - this.elapsedMs);
  }

  forceClear(durationMs: number): void {
    this.lockedRemainingMs = Math.max(this.lockedRemainingMs, durationMs);
    this.mode = 'locked_clear';
    this.elapsedMs = 0;
  }

  /** Advance weather clock; returns true if mode flipped this step. */
  advance(deltaMs: number): boolean {
    if (deltaMs <= 0) return false;

    if (this.lockedRemainingMs > 0) {
      this.lockedRemainingMs = Math.max(0, this.lockedRemainingMs - deltaMs);
      if (this.lockedRemainingMs === 0) {
        this.mode = 'clear';
        this.elapsedMs = 0;
        return true;
      }
      return false;
    }

    this.elapsedMs += deltaMs;
    let changed = false;

    while (this.elapsedMs >= this.currentDurationMs) {
      this.elapsedMs -= this.currentDurationMs;
      if (this.mode === 'clear') {
        this.mode = this.gatheringMs > 0 ? 'gathering' : 'cloudy';
      } else if (this.mode === 'gathering') {
        this.mode = 'cloudy';
      } else {
        this.mode = 'clear';
      }
      changed = true;
    }

    return changed;
  }
}

interface StormCloud {
  x: number;
  y: number;
  w: number;
  speed: number;
}

/**
 * Phaser weather controller: drives sky darkening, drifting dark stormclouds
 * with crackling static sparks, 2-second gathering telegraph, and HUD updates.
 */
export class WeatherSystem {
  readonly cycle: WeatherCycle;
  private tintOverlay: Phaser.GameObjects.Rectangle;
  private stormGraphics: Phaser.GameObjects.Graphics;
  private stormClouds: StormCloud[] = [];
  private rainDrops: Array<{ x: number; y: number; speed: number; len: number }> = [];
  private emitAccum = 0;
  private sparkTimerMs = 0;

  constructor(
    private scene: Phaser.Scene,
    schedule: WeatherSchedule,
  ) {
    this.cycle = new WeatherCycle(schedule);

    this.tintOverlay = scene.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x060d1f, this.cycle.isCloudy ? 0.42 : 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.weather);

    this.stormGraphics = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(DEPTH.weather + 1);

    for (let i = 0; i < 8; i++) {
      this.stormClouds.push({
        x: (i * 150) % (GAME.WIDTH + 160),
        y: 52 + (i % 3) * 26,
        w: 110 + (i % 3) * 40,
        speed: 22 + (i % 4) * 9,
      });
    }

    for (let i = 0; i < 42; i++) {
      this.rainDrops.push({
        x: Math.random() * GAME.WIDTH,
        y: Math.random() * GAME.HEIGHT,
        speed: 380 + Math.random() * 240,
        len: 10 + Math.random() * 11,
      });
    }

    this.broadcast();
  }

  get isCloudy(): boolean {
    return this.cycle.isCloudy;
  }

  get mode(): WeatherMode {
    return this.cycle.mode;
  }

  forceClear(durationMs: number): void {
    this.cycle.forceClear(durationMs);
    this.broadcast();
    bus.emit('toast', {
      text: 'Sky-Seal Mandate! Thunder God locks the sky to CLEAR!',
    });
  }

  update(delta: number): void {
    const flipped = this.cycle.advance(delta);
    const dt = Math.min(delta, 50) / 1000;

    const targetAlpha = this.cycle.isCloudy ? 0.42 : this.cycle.isGathering ? 0.2 : 0;
    const nextAlpha =
      this.tintOverlay.alpha + (targetAlpha - this.tintOverlay.alpha) * Math.min(1, dt * 3.5);
    this.tintOverlay.setAlpha(nextAlpha);

    this.stormGraphics.clear();

    // Drift dark stormclouds across upper sky during gathering & cloudy phases
    if (nextAlpha > 0.05) {
      const cloudAlpha = Math.min(0.78, nextAlpha * 1.6);
      this.stormGraphics.fillStyle(0x1e293b, cloudAlpha);
      for (const c of this.stormClouds) {
        c.x -= c.speed * dt;
        if (c.x < -c.w) c.x = GAME.WIDTH + c.w * 0.5;
        this.stormGraphics.fillEllipse(c.x, c.y, c.w, 28);
        this.stormGraphics.fillEllipse(c.x + c.w * 0.25, c.y - 9, c.w * 0.7, 24);
      }
    }

    // Crackling static sparks inside stormclouds + rain streaks when Cloudy
    if (this.cycle.isCloudy) {
      this.sparkTimerMs += delta;
      if (this.sparkTimerMs >= 260) {
        this.sparkTimerMs = 0;
        const c = this.stormClouds[Math.floor(Math.random() * this.stormClouds.length)];
        if (c) {
          this.stormGraphics.lineStyle(2, 0x7dd3fc, 0.9);
          this.stormGraphics.beginPath();
          this.stormGraphics.moveTo(c.x - 10, c.y);
          this.stormGraphics.lineTo(c.x + 2, c.y + 8);
          this.stormGraphics.lineTo(c.x - 4, c.y + 15);
          this.stormGraphics.strokePath();
        }
      }

      this.stormGraphics.lineStyle(1.5, 0x7dd3fc, nextAlpha * 0.95);
      for (const drop of this.rainDrops) {
        drop.x -= drop.speed * 0.24 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > GAME.HEIGHT + 20) {
          drop.y = -20;
          drop.x = Math.random() * (GAME.WIDTH + 120);
        }
        if (drop.x < -20) drop.x = GAME.WIDTH + 20;

        this.stormGraphics.beginPath();
        this.stormGraphics.moveTo(drop.x, drop.y);
        this.stormGraphics.lineTo(drop.x - drop.len * 0.24, drop.y + drop.len);
        this.stormGraphics.strokePath();
      }
    }

    if (flipped) {
      if (this.cycle.mode === 'gathering') {
        bus.emit('toast', { text: 'Stormclouds gathering... Cloudy Ultimate soon!' });
      } else if (this.cycle.mode === 'cloudy') {
        this.scene.cameras.main.flash(110, 140, 210, 255, false);
        bus.emit('toast', { text: 'CLOUDY SKY! [L / Q] Cloudy Sky Ultimate READY!' });
      }
      this.broadcast();
      return;
    }

    this.emitAccum += delta;
    if (this.emitAccum >= 160) {
      this.emitAccum = 0;
      this.broadcast();
    }
  }

  private broadcast(): void {
    bus.emit('weather:changed', {
      mode: this.cycle.mode,
      remainingMs: this.cycle.remainingMs,
      totalMs: this.cycle.currentDurationMs,
      lockedByBoss: this.cycle.isLockedClear,
    });
  }

  destroy(): void {
    this.tintOverlay.destroy();
    this.stormGraphics.destroy();
  }
}
