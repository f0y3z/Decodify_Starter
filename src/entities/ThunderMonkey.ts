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
  ): void;
}

export interface CombatArenaScene extends Phaser.Scene {
  weather?: WeatherSystem;
  getCombatTargets(): CombatTarget[];
  burst(x: number, y: number, tint: number, quantity: number): void;
}

export const SKILL_COSTS = {
  hammer: 1,
  thunder: 3,
  ultimate: 0,
} as const;

export const SKILL_COOLDOWNS_MS = {
  hammer: 280,
  thunder: 850,
  ultimate: 8000,
} as const;

const TRICKLE_INTERVAL_MS = 4000;

/**
 * Thunder Monkey: rebellious warrior wielding the stolen thunder-hammer.
 * Adds Power Flash energy management, Hammer Strike, Summon Thunder,
 * and the weather-gated Cloudy Sky Ultimate.
 */
export class ThunderMonkey extends Player {
  private hammerCdMs = 0;
  private thunderCdMs = 0;
  private ultimateCdMs = 0;
  private trickleMs = 0;
  private hudEmitMs = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec);
  }

  override update(time: number, delta: number): void {
    const prevVelY = this.body.velocity.y;
    super.update(time, delta);
    if (this.dead) return;

    // Jump sound on upward launch transition
    if (prevVelY >= -10 && this.body.velocity.y < -200) {
      sfx.jump();
    }

    this.hammerCdMs = Math.max(0, this.hammerCdMs - delta);
    this.thunderCdMs = Math.max(0, this.thunderCdMs - delta);
    this.ultimateCdMs = Math.max(0, this.ultimateCdMs - delta);

    // Prevent soft-locks: slow trickle to 1 Power when completely depleted
    if (gameState.power <= 0) {
      this.trickleMs += delta;
      if (this.trickleMs >= TRICKLE_INTERVAL_MS) {
        this.trickleMs = 0;
        gameState.gainPower(1);
        this.spawnSparkRing(this.x, this.y, 0x38bdf8, 18);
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
    });
  }

  /** Skill 1: Hammer Strike (1 Power) — fast close-range melee shockwave. */
  tryHammerStrike(): boolean {
    if (this.hammerCdMs > 0) return false;
    if (!gameState.spendPower(SKILL_COSTS.hammer)) {
      bus.emit('toast', { text: 'Need 1 Power Flash for Hammer Strike!' });
      return false;
    }

    this.hammerCdMs = SKILL_COOLDOWNS_MS.hammer;
    sfx.hammer();

    const dir = this.direction;
    const hitX = this.x + dir * 32;
    const hitY = this.y;

    const arc = this.scene.add
      .image(this.x + dir * 24, this.y - 2, TEX.hammerArc)
      .setDepth(DEPTH.effects)
      .setFlipX(dir < 0)
      .setScale(0.85);
    this.scene.tweens.add({
      targets: arc,
      alpha: 0,
      scaleX: 1.25,
      scaleY: 1.15,
      duration: 150,
      onComplete: () => arc.destroy(),
    });

    let hits = 0;
    for (const target of this.arena.getCombatTargets()) {
      if (!target.alive) continue;
      const dx = (target.x - this.x) * dir;
      const dy = Math.abs(target.y - hitY);
      if (dx >= -14 && dx <= 76 && dy <= 52) {
        target.takeDamage(35, 220, dir * 180, 'hammer');
        hits += 1;
      }
    }

    if (hits > 0) {
      this.arena.burst(hitX, hitY, 0x38bdf8, 8);
      this.scene.cameras.main.shake(65, 0.004);
    }
    this.emitSkillState();
    return true;
  }

  /** Skill 2: Summon Thunder (3 Power) — vertical lightning bolt onto nearby enemies/boss. */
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
    let bestDist = 420;

    for (const target of targets) {
      const dist = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = target;
      }
    }

    const strikeX = bestTarget ? bestTarget.x : this.x + this.direction * 110;
    const strikeY = bestTarget ? bestTarget.y : this.y;

    const bolt = this.scene.add
      .image(strikeX, strikeY - 88, TEX.lightningBolt)
      .setDepth(DEPTH.effects + 2)
      .setScale(1.25, 1.15);
    this.scene.tweens.add({
      targets: bolt,
      alpha: 0,
      scaleX: 0.4,
      duration: 240,
      onComplete: () => bolt.destroy(),
    });

    this.spawnSparkRing(strikeX, strikeY, 0xfef08a, 42);
    this.arena.burst(strikeX, strikeY, 0xfef08a, 14);
    this.scene.cameras.main.shake(110, 0.0065);

    for (const target of targets) {
      const dist = Phaser.Math.Distance.Between(strikeX, strikeY, target.x, target.y);
      if (dist <= 68) {
        const kb = target.x < this.x ? -120 : 120;
        target.takeDamage(55, 1200, kb, 'thunder');
      }
    }

    this.emitSkillState();
    return true;
  }

  /**
   * Skill 3: Cloudy Sky Ultimate (Cloudy Weather + Cooldown).
   * Radial storm shockwave that destroys all nearby minions and shocks/stuns the boss.
   */
  tryCloudyUltimate(): boolean {
    if (!this.arena.weather?.isCloudy) {
      bus.emit('toast', { text: 'Cloudy Sky Ultimate requires CLOUDY weather!' });
      return false;
    }
    if (this.ultimateCdMs > 0) return false;

    this.ultimateCdMs = SKILL_COOLDOWNS_MS.ultimate;
    sfx.ultimate();

    const radius = 480;
    this.spawnSparkRing(this.x, this.y, 0x38bdf8, radius);
    this.spawnSparkRing(this.x, this.y, 0xfef08a, radius * 0.72);
    this.arena.burst(this.x, this.y, 0x38bdf8, 22);
    this.scene.cameras.main.flash(220, 180, 235, 255);
    this.scene.cameras.main.shake(220, 0.011);

    for (const target of this.arena.getCombatTargets()) {
      if (!target.alive) continue;
      const dist = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);
      if (dist > radius) continue;

      const kb = target.x < this.x ? -240 : 240;
      if (target.isBoss) {
        // Shock & stun boss heavily without one-shotting it
        const bossDamage = Math.min(60, Math.max(30, Math.floor(target.maxHp * 0.28)));
        target.takeDamage(bossDamage, 2200, kb, 'ultimate');
      } else {
        // Instantly vaporize surrounding Dominion army minions
        target.takeDamage(9999, 0, kb, 'ultimate');
      }
    }

    this.emitSkillState();
    return true;
  }

  private spawnSparkRing(x: number, y: number, color: number, maxRadius: number): void {
    const ring = this.scene.add.circle(x, y, 14, color, 0.25).setDepth(DEPTH.effects + 1);
    ring.setStrokeStyle(3, color, 0.95);
    this.scene.tweens.add({
      targets: ring,
      radius: maxRadius,
      alpha: 0,
      duration: 340,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        // Keep stroke crisp while tweening scale via radius
        ring.setRadius(ring.radius);
      },
      onComplete: () => ring.destroy(),
    });
  }
}
