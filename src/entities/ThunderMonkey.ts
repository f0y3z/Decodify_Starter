import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { sfx } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Player } from '@/entities/Player';
import type { PlayerSpec } from '@/content/player';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import type { WeatherSystem } from '@/systems/WeatherSystem';

export interface CombatTarget {
  x: number;
  y: number;
  alive: boolean;
  isBoss: boolean;
  maxHp: number;
  takeDamage(
    amount: number,
    stunMs: number,
    knockbackX: number,
    source: 'hammer' | 'thunder' | 'ultimate' | 'stomp',
    attackerX?: number,
  ): void;
}

export interface CombatArenaScene extends Phaser.Scene {
  weather?: WeatherSystem;
  getCombatTargets(): CombatTarget[];
  burst(x: number, y: number, tint: number, quantity: number): void;
  drawLightningStrike(targetX: number, targetY: number, color?: number): void;
}

export const SKILL_COSTS = {
  hammer: 1,
  thunder: 3,
  ultimate: 0,
} as const;

export const SKILL_COOLDOWNS_MS = {
  hammer: 260,
  thunder: 850,
  ultimate: 8000,
} as const;

const TRICKLE_INTERVAL_MS = 3800;

/**
 * Thunder Monkey v2:
 * - Nimbus Cloud-Hop double jump (`tryAirJump`) with cloud puff VFX
 * - Glowing cyan storm-aura when Cloudy weather is active
 * - Hammer Strike (1 Power): crisp golden-white melee arc + hit-stop micro-shake
 * - Summon Thunder (3 Power): thick jagged sky-to-target lightning bolt + screen flash
 * - Cloudy Sky Ultimate (Cloudy + Cooldown): shockwave + bolts obliterating minions & stunning Boss
 */
export class ThunderMonkey extends Player {
  private hammerCdMs = 0;
  private thunderCdMs = 0;
  private ultimateCdMs = 0;
  private trickleMs = 0;
  private hudEmitMs = 0;
  private airJumpsLeft = 1;
  private stormAura: Phaser.GameObjects.Arc;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec);

    this.stormAura = scene.add
      .circle(x, y, 22, 0x38bdf8, 0.14)
      .setDepth(DEPTH.player - 1)
      .setStrokeStyle(1.5, 0x7dd3fc, 0.55)
      .setVisible(false);
  }

  protected override tryAirJump(): boolean {
    if (this.airJumpsLeft <= 0) return false;
    this.airJumpsLeft -= 1;
    this.body.setVelocityY(-425);
    sfx.jump();

    // Nimbus Cloud-Hop puff beneath feet
    const puff = this.scene.add
      .image(this.x, this.body.bottom + 2, TEX.cloudPuff)
      .setDepth(DEPTH.effects)
      .setScale(1.1);
    this.scene.tweens.add({
      targets: puff,
      scaleX: 1.8,
      scaleY: 1.4,
      alpha: 0,
      y: puff.y + 8,
      duration: 280,
      onComplete: () => puff.destroy(),
    });
    return true;
  }

  override update(time: number, delta: number): void {
    const prevVelY = this.body.velocity.y;
    super.update(time, delta);
    if (this.dead) {
      this.stormAura.setVisible(false);
      return;
    }

    if (this.body.blocked.down) {
      this.airJumpsLeft = 1;
    }

    if (prevVelY >= -10 && this.body.velocity.y < -200 && this.body.blocked.down === false) {
      sfx.jump();
    }

    // Subtle glowing storm-aura when Cloudy weather empowers Ultimate
    const isCloudy = Boolean(this.arena.weather?.isCloudy);
    this.stormAura.setPosition(this.x, this.y);
    this.stormAura.setVisible(isCloudy);
    if (isCloudy) {
      const pulse = 1 + 0.12 * Math.sin(time / 120);
      this.stormAura.setScale(pulse);
    }

    this.hammerCdMs = Math.max(0, this.hammerCdMs - delta);
    this.thunderCdMs = Math.max(0, this.thunderCdMs - delta);
    this.ultimateCdMs = Math.max(0, this.ultimateCdMs - delta);

    // Passive recovery trickle when completely depleted so player never soft-locks
    if (gameState.power <= 0) {
      this.trickleMs += delta;
      if (this.trickleMs >= TRICKLE_INTERVAL_MS) {
        this.trickleMs = 0;
        gameState.gainPower(1);
        this.spawnSparkRing(this.x, this.y, 0x38bdf8, 20);
      }
    } else {
      this.trickleMs = 0;
    }

    if (input.consumeHammer()) this.tryHammerStrike();
    if (input.consumeThunder()) this.trySummonThunder();
    if (input.consumeUltimate()) this.tryCloudyUltimate();

    this.hudEmitMs += delta;
    if (this.hudEmitMs >= 100) {
      this.hudEmitMs = 0;
      this.emitSkillState();
    }
  }

  override destroy(fromScene?: boolean): void {
    this.stormAura?.destroy();
    super.destroy(fromScene);
  }

  private get arena(): CombatArenaScene {
    return this.scene as CombatArenaScene;
  }

  private emitSkillState(): void {
    bus.emit('skills:changed', {
      hammerCooldownMs: this.hammerCdMs,
      thunderCooldownMs: this.thunderCdMs,
      ultimateCooldownMs: this.ultimateCdMs,
      power: gameState.power,
      isCloudy: Boolean(this.arena.weather?.isCloudy),
      lockedByBoss: Boolean(this.arena.weather?.cycle.isLockedClear),
    });
  }

  /** Skill 1: Hammer Strike (1 Power) — golden-white arc slash + hitstop/micro-shake. */
  tryHammerStrike(): boolean {
    if (this.hammerCdMs > 0) return false;
    if (!gameState.spendPower(SKILL_COSTS.hammer)) {
      bus.emit('toast', { text: 'Need 1 Power Flash for Hammer Strike!' });
      return false;
    }

    this.hammerCdMs = SKILL_COOLDOWNS_MS.hammer;
    sfx.hammer();

    const dir = this.direction;
    const hitX = this.x + dir * 34;
    const hitY = this.y;

    const arc = this.scene.add
      .image(this.x + dir * 26, this.y - 2, TEX.hammerArc)
      .setDepth(DEPTH.effects + 1)
      .setFlipX(dir < 0)
      .setScale(0.92);
    this.scene.tweens.add({
      targets: arc,
      alpha: 0,
      scaleX: 1.35,
      scaleY: 1.2,
      duration: 140,
      onComplete: () => arc.destroy(),
    });

    let hits = 0;
    for (const target of this.arena.getCombatTargets()) {
      if (!target.alive) continue;
      const dx = (target.x - this.x) * dir;
      const dy = Math.abs(target.y - hitY);
      if (dx >= -16 && dx <= 80 && dy <= 54) {
        target.takeDamage(36, 220, dir * 185, 'hammer', this.x);
        hits += 1;
      }
    }

    if (hits > 0) {
      this.arena.burst(hitX, hitY, 0xfef08a, 10);
      this.scene.cameras.main.shake(70, 0.0045);
    }
    this.emitSkillState();
    return true;
  }

  /** Skill 2: Summon Thunder (3 Power) — thick multi-segment jagged sky-to-target bolt. */
  trySummonThunder(): boolean {
    if (this.thunderCdMs > 0) return false;
    if (!gameState.spendPower(SKILL_COSTS.thunder)) {
      bus.emit('toast', { text: 'Need 3 Power Flash to Summon Thunder!' });
      return false;
    }

    this.thunderCdMs = SKILL_COOLDOWNS_MS.thunder;
    sfx.thunder();

    const targets = this.arena.getCombatTargets().filter((t) => t.alive);
    let bestTarget: CombatTarget | null = null;
    let bestDist = 440;

    for (const target of targets) {
      const dist = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = target;
      }
    }

    const strikeX = bestTarget ? bestTarget.x : this.x + this.direction * 115;
    const strikeY = bestTarget ? bestTarget.y : this.y;

    this.arena.drawLightningStrike(strikeX, strikeY, 0x38bdf8);
    this.spawnSparkRing(strikeX, strikeY, 0xfef08a, 54);
    this.arena.burst(strikeX, strikeY, 0xfef08a, 16);
    this.scene.cameras.main.flash(90, 200, 235, 255);
    this.scene.cameras.main.shake(125, 0.0075);

    for (const target of targets) {
      const dist = Phaser.Math.Distance.Between(strikeX, strikeY, target.x, target.y);
      if (dist <= 74) {
        const kb = target.x < this.x ? -120 : 120;
        target.takeDamage(58, 1250, kb, 'thunder', this.x);
      }
    }

    this.emitSkillState();
    return true;
  }

  /**
   * Skill 3: Cloudy Sky Ultimate (Cloudy Weather + Cooldown).
   * Expanding shockwave + simultaneous jagged bolts striking all nearby minions and stunning the Boss.
   */
  tryCloudyUltimate(): boolean {
    if (this.arena.weather?.cycle.isLockedClear) {
      bus.emit('toast', { text: 'Sky-Seal Mandate blocks Cloudy Ultimate!' });
      return false;
    }
    if (!this.arena.weather?.isCloudy) {
      bus.emit('toast', { text: 'Cloudy Sky Ultimate requires CLOUDY weather!' });
      return false;
    }
    if (this.ultimateCdMs > 0) return false;

    this.ultimateCdMs = SKILL_COOLDOWNS_MS.ultimate;
    sfx.ultimate();

    const radius = 500;
    this.spawnSparkRing(this.x, this.y, 0x38bdf8, radius);
    this.spawnSparkRing(this.x, this.y, 0xfef08a, radius * 0.72);
    this.arena.burst(this.x, this.y, 0x38bdf8, 24);
    this.scene.cameras.main.flash(180, 200, 235, 255);
    this.scene.cameras.main.shake(220, 0.011);

    for (const target of this.arena.getCombatTargets()) {
      if (!target.alive) continue;
      const dist = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
      if (dist > radius) continue;

      this.arena.drawLightningStrike(target.x, target.y, target.isBoss ? 0xfde047 : 0x38bdf8);

      const kb = target.x < this.x ? -240 : 240;
      if (target.isBoss) {
        const bossDamage = Math.min(65, Math.max(32, Math.floor(target.maxHp * 0.28)));
        target.takeDamage(bossDamage, 2200, kb, 'ultimate', this.x);
      } else {
        target.takeDamage(9999, 0, kb, 'ultimate', this.x);
      }
    }

    this.emitSkillState();
    return true;
  }

  private spawnSparkRing(x: number, y: number, color: number, maxRadius: number): void {
    const ring = this.scene.add.circle(x, y, 14, color, 0.24).setDepth(DEPTH.effects + 1);
    ring.setStrokeStyle(3, color, 0.95);
    this.scene.tweens.add({
      targets: ring,
      radius: maxRadius,
      alpha: 0,
      duration: 340,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }
}
