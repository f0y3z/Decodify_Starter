import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { getLevelMeta } from '@/config/levels';
import { sfx } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { ArmyEnemy } from '@/entities/ArmyEnemy';
import type { CombatTarget } from '@/entities/ThunderMonkey';
import type { GameScene } from '@/scenes/GameScene';
import type { BossConfig } from '@/types';

/**
 * End-of-level Dominion Commander Boss.
 * Awakens when Thunder Monkey enters the arena, fires storm orbs,
 * periodically summons 1..4 ArmyEnemy minions, and opens the
 * LLM Persuasion Gate upon defeat.
 */
export class Boss extends Phaser.Physics.Arcade.Sprite implements CombatTarget {
  declare body: Phaser.Physics.Arcade.Body;

  readonly isBoss = true;
  readonly config: BossConfig;
  readonly maxHp: number;

  hp: number;
  alive = true;
  engaged = false;
  contactDamage = 22;

  private stunUntil = 0;
  private attackTimerMs = 0;
  private summonTimerMs = 0;
  private direction = -1;
  private summonedMinions: ArmyEnemy[] = [];

  constructor(scene: GameScene, x: number, y: number, levelId?: string) {
    const meta = getLevelMeta(levelId ?? scene.levelDef.id);
    super(scene, x, y, meta.boss.texture);

    this.config = meta.boss;
    this.maxHp = meta.boss.maxHp;
    this.hp = this.maxHp;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.boss);
    this.setScale(1.18);
    this.body.setSize(38, 46);
    this.body.setOffset(9, 8);
    this.body.setCollideWorldBounds(true);

    // Trigger first summon relatively quickly after engaging
    this.summonTimerMs = meta.boss.summonIntervalMs * 0.55;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.alive) return;

    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    if (!player || player.dead) return;

    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    if (!this.engaged) {
      if (dist <= 470 || player.x >= this.x - 420) {
        this.engage();
      } else {
        this.body.setVelocityX(0);
        return;
      }
    }

    const stunned = time < this.stunUntil;
    if (stunned) {
      this.body.setVelocityX(this.body.velocity.x * 0.85);
      return;
    }

    // Move toward player / patrol arena
    const dx = player.x - this.x;
    if (Math.abs(dx) > 48) {
      this.direction = dx > 0 ? 1 : -1;
    }
    this.body.setVelocityX(this.direction * this.config.speed);
    this.setFlipX(this.direction > 0);

    // Occasional leap if blocked or player is higher up
    if (this.body.blocked.down && (this.body.blocked.left || this.body.blocked.right || player.y < this.y - 72)) {
      if (Math.random() < 0.04) {
        this.body.setVelocityY(-430);
      }
    }

    // Periodic Storm Orb attack
    this.attackTimerMs += delta;
    if (this.attackTimerMs >= this.config.attackCooldownMs) {
      this.attackTimerMs = 0;
      this.fireStormOrb(player.x, player.y);
    }

    // Periodic Multi-Minion Wave Spawner (1..4 minions capped on screen)
    this.summonTimerMs += delta;
    if (this.summonTimerMs >= this.config.summonIntervalMs) {
      this.summonTimerMs = 0;
      this.summonMinionWave();
    }
  }

  private engage(): void {
    this.engaged = true;
    bus.emit('boss:spawned', {
      bossId: this.config.id,
      name: this.config.name,
      rank: this.config.rank,
      hp: this.hp,
      maxHp: this.maxHp,
    });
    bus.emit('toast', {
      text: `${this.config.name} (${this.config.rank}) blocks the Sky-Seal!`,
    });
  }

  private fireStormOrb(targetX: number, targetY: number): void {
    const gameScene = this.scene as GameScene;
    const angle = Phaser.Math.Angle.Between(this.x, this.y - 8, targetX, targetY);
    const speed = 240 + (this.config.minionsPerWave - 1) * 28;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;

    gameScene.spawnBossOrb(this.x, this.y - 8, vx, vy);
  }

  private summonMinionWave(): void {
    const gameScene = this.scene as GameScene;
    this.summonedMinions = this.summonedMinions.filter((m) => m.active && m.alive);

    const room = Math.max(0, this.config.maxActiveMinions - this.summonedMinions.length);
    const count = Math.min(this.config.minionsPerWave, room);
    if (count <= 0) return;

    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 52 + (Math.random() * 18 - 9);
      const spawnX = Phaser.Math.Clamp(this.x + offset, 64, gameScene.level.widthPx - 64);
      const spawnY = this.y - 24;

      const minion = new ArmyEnemy(gameScene, spawnX, spawnY, {
        hp: 25 + this.config.minionsPerWave * 5,
        speed: 74 + this.config.minionsPerWave * 6,
        summoned: true,
      });
      gameScene.groups.enemies.add(minion);
      this.summonedMinions.push(minion);
      gameScene.burst(spawnX, spawnY, 0xa855f7, 8);
    }

    bus.emit('toast', {
      text: `${this.config.name} summons ${count} Dominion trooper${count > 1 ? 's' : ''}!`,
    });
  }

  takeDamage(
    amount: number,
    stunMs: number,
    knockbackX: number,
    source: 'hammer' | 'thunder' | 'ultimate' | 'stomp',
  ): void {
    if (!this.alive) return;
    if (!this.engaged) this.engage();

    this.hp = Math.max(0, this.hp - amount);
    const wasStunned = this.scene.time.now < this.stunUntil;
    this.stunUntil = Math.max(this.stunUntil, this.scene.time.now + stunMs);

    if (knockbackX !== 0) {
      this.body.setVelocityX(knockbackX * 0.45);
    }

    this.setTint(source === 'ultimate' || source === 'thunder' ? 0x38bdf8 : 0xffffff);
    this.scene.time.delayedCall(140, () => {
      if (this.active && this.alive) {
        if (this.scene.time.now < this.stunUntil) this.setTint(0x7dd3fc);
        else this.clearTint();
      }
    });

    if (stunMs >= 1000 && !wasStunned) {
      this.scene.time.delayedCall(stunMs, () => {
        if (this.active && this.alive) this.clearTint();
      });
    }

    bus.emit('boss:hp', {
      hp: this.hp,
      maxHp: this.maxHp,
      stunned: this.scene.time.now < this.stunUntil,
    });

    if (this.hp <= 0) {
      this.defeat();
    }
  }

  private defeat(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(false);
    this.setTint(0xfef08a);

    // Clear active summoned minions when boss kneels
    for (const minion of this.summonedMinions) {
      if (minion.active && minion.alive) minion.kill();
    }
    this.summonedMinions = [];

    sfx.thunder();
    const gameScene = this.scene as GameScene;
    gameScene.burst(this.x, this.y, 0xfef08a, 24);
    gameScene.cameras.main.shake(180, 0.008);

    bus.emit('boss:defeated', {
      bossId: this.config.id,
      levelId: gameScene.levelDef.id,
    });

    gameScene.onBossDefeated(this);
  }
}
