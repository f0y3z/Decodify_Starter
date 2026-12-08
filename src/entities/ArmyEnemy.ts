import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { sfx } from '@/core/audio';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { CombatTarget } from '@/entities/ThunderMonkey';
import type { GameScene } from '@/scenes/GameScene';
import { gameState } from '@/systems/GameState';

export interface ArmyEnemyOptions {
  texture?: string;
  hp?: number;
  speed?: number;
  points?: number;
  summoned?: boolean;
}

/**
 * Biome-specific Nimbus Dominion trooper minion:
 * - Level 1: Gate Sentry (`enemy-sentry`)
 * - Level 2: Copper Conduit Trooper (`enemy-conduit`)
 * - Level 3: Tempest Ravager (`enemy-ravager`)
 * - Level 4: Seraphic Guard (`enemy-seraph`)
 */
export class ArmyEnemy extends Enemy implements CombatTarget {
  readonly isBoss = false;
  readonly texKey: string;
  maxHp: number;
  hp: number;
  contactDamage = 15;

  private direction = -1;
  private stunUntil = 0;
  private summoned: boolean;

  constructor(scene: Phaser.Scene, x: number, y: number, options: ArmyEnemyOptions = {}) {
    const texKey = options.texture ?? TEX.sentry;
    super(scene, x, y, texKey, 0);

    this.texKey = texKey;
    this.maxHp = options.hp ?? 35;
    this.hp = this.maxHp;
    this.speed = options.speed ?? 72;
    this.points = options.points ?? 120;
    this.summoned = options.summoned ?? false;

    this.setDepth(DEPTH.enemies);
    this.body.setSize(22, 24);
    this.body.setOffset(5, 8);
    this.play(`${this.texKey}-move`);
    const gameScene = scene as Partial<GameScene>;
    gameScene.groups?.enemies.add(this);
  }

  takeDamage(
    amount: number,
    stunMs: number,
    knockbackX: number,
    source: 'hammer' | 'thunder' | 'ultimate' | 'stomp',
  ): void {
    if (!this.alive) return;

    this.hp = Math.max(0, this.hp - amount);
    this.stunUntil = Math.max(this.stunUntil, this.scene.time.now + stunMs);

    if (knockbackX !== 0) {
      this.body.setVelocity(knockbackX, -130);
    }

    this.play(`${this.texKey}-hurt`, true);
    this.setTint(source === 'thunder' || source === 'ultimate' ? 0x38bdf8 : 0xffffff);
    this.scene.time.delayedCall(150, () => {
      if (this.active && this.alive) {
        this.clearTint();
        this.play(`${this.texKey}-move`, true);
      }
    });

    if (this.hp <= 0) {
      this.defeat();
    }
  }

  private defeat(): void {
    if (!this.alive) return;
    sfx.enemyDown();
    const gain = gameState.powerPerKill;
    gameState.gainPower(gain);
    gameState.addScore(this.points);

    const gameScene = this.scene as Partial<GameScene>;
    gameScene.burst?.(this.x, this.y, 0x38bdf8, 10);
    this.showFloatingGain(`+${gain}⚡`);

    this.kill();
  }

  private showFloatingGain(label: string): void {
    const txt = this.scene.add
      .text(this.x, this.y - 16, label, {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 2);
    this.scene.tweens.add({
      targets: txt,
      y: txt.y - 24,
      alpha: 0,
      duration: 550,
      onComplete: () => txt.destroy(),
    });
  }

  protected override tick(time: number): void {
    if (!this.body) return;

    if (time < this.stunUntil) {
      this.body.setVelocityX(this.body.velocity.x * 0.88);
      return;
    }

    const gameScene = this.scene as GameScene;
    if (gameScene.introActive) {
      this.body.setVelocityX(0);
      return;
    }

    const player = gameScene.player;
    const distToPlayer = player ? Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) : 9999;

    if (player && !player.dead && (this.summoned || distToPlayer < 260)) {
      if (Math.abs(player.x - this.x) > 14) {
        this.direction = player.x < this.x ? -1 : 1;
      }
    } else {
      if (this.body.blocked.left) this.direction = 1;
      else if (this.body.blocked.right) this.direction = -1;

      if (this.body.blocked.down && gameScene.level) {
        const aheadX = this.x + this.direction * 18;
        const footY = this.body.bottom + 8;
        if (!gameScene.level.isSolidAt(aheadX, footY)) {
          this.direction *= -1;
        }
      }
    }

    const chaseSpeed = this.summoned || distToPlayer < 260 ? this.speed * 1.15 : this.speed;
    this.body.setVelocityX(this.direction * chaseSpeed);
    this.setFlipX(this.direction < 0);
  }
}
