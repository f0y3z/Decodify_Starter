import type Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import type { WeatherMode, WeatherSchedule } from '@/types';

/**
 * Pure weather state machine (Phaser-free, unit-testable) that cycles
 * between `clear` and `cloudy` based on each level's storm schedule.
 */
export class WeatherCycle {
  mode: WeatherMode;
  elapsedMs = 0;

  constructor(readonly schedule: WeatherSchedule) {
    this.mode = schedule.startMode;
  }

  get isCloudy(): boolean {
    return this.mode === 'cloudy';
  }

  get currentDurationMs(): number {
    return this.mode === 'cloudy' ? this.schedule.cloudyMs : this.schedule.clearMs;
  }

  get remainingMs(): number {
    return Math.max(0, this.currentDurationMs - this.elapsedMs);
  }

  get progress(): number {
    const total = this.currentDurationMs;
    return total > 0 ? Math.min(1, this.elapsedMs / total) : 1;
  }

  /** Advance weather clock; returns true if mode flipped this step. */
  advance(deltaMs: number): boolean {
    if (deltaMs <= 0) return false;
    this.elapsedMs += deltaMs;
    let changed = false;

    while (this.elapsedMs >= this.currentDurationMs) {
      this.elapsedMs -= this.currentDurationMs;
      this.mode = this.mode === 'cloudy' ? 'clear' : 'cloudy';
      changed = true;
    }

    return changed;
  }
}

/**
 * Phaser weather controller: drives visual storm tint, rain/cloud streaks,
 * and broadcasts weather state to the HUD.
 */
export class WeatherSystem {
  readonly cycle: WeatherCycle;
  private tintOverlay: Phaser.GameObjects.Rectangle;
  private rainLines: Phaser.GameObjects.Graphics;
  private rainDrops: Array<{ x: number; y: number; speed: number; len: number }> = [];
  private emitAccum = 0;

  constructor(
    private scene: Phaser.Scene,
    schedule: WeatherSchedule,
  ) {
    this.cycle = new WeatherCycle(schedule);

    this.tintOverlay = scene.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x091529, this.cycle.isCloudy ? 0.34 : 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.weather);

    this.rainLines = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(DEPTH.weather + 1);

    for (let i = 0; i < 36; i++) {
      this.rainDrops.push({
        x: Math.random() * GAME.WIDTH,
        y: Math.random() * GAME.HEIGHT,
        speed: 360 + Math.random() * 240,
        len: 10 + Math.random() * 10,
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

  update(delta: number): void {
    const flipped = this.cycle.advance(delta);
    const dt = Math.min(delta, 50) / 1000;

    // Smooth visual transition between Clear and Cloudy skies
    const targetAlpha = this.cycle.isCloudy ? 0.36 : 0;
    const nextAlpha = this.tintOverlay.alpha + (targetAlpha - this.tintOverlay.alpha) * Math.min(1, dt * 4);
    this.tintOverlay.setAlpha(nextAlpha);

    // Draw drifting storm streaks when cloudy
    this.rainLines.clear();
    if (nextAlpha > 0.04) {
      this.rainLines.lineStyle(1.5, 0x7dd3fc, nextAlpha * 0.9);
      for (const drop of this.rainDrops) {
        drop.x -= drop.speed * 0.25 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > GAME.HEIGHT + 20) {
          drop.y = -20;
          drop.x = Math.random() * (GAME.WIDTH + 120);
        }
        if (drop.x < -20) drop.x = GAME.WIDTH + 20;

        this.rainLines.beginPath();
        this.rainLines.moveTo(drop.x, drop.y);
        this.rainLines.lineTo(drop.x - drop.len * 0.25, drop.y + drop.len);
        this.rainLines.strokePath();
      }
    }

    if (flipped) {
      if (this.cycle.isCloudy) {
        this.scene.cameras.main.flash(140, 140, 210, 255, false);
        bus.emit('toast', { text: 'Storm clouds gather! [L / Q] Cloudy Sky Ultimate READY!' });
      }
      this.broadcast();
      return;
    }

    this.emitAccum += delta;
    if (this.emitAccum >= 180) {
      this.emitAccum = 0;
      this.broadcast();
    }
  }

  private broadcast(): void {
    bus.emit('weather:changed', {
      mode: this.cycle.mode,
      remainingMs: this.cycle.remainingMs,
      totalMs: this.cycle.currentDurationMs,
    });
  }

  destroy(): void {
    this.tintOverlay.destroy();
    this.rainLines.destroy();
  }
}
