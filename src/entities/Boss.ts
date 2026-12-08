import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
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
 * Awakens when Thunder Monkey crosses the Boss Arena threshold (`arenaStartTile`),
 * locks the arena with an energy barrier, executes personalized telegraphed signature
 * attacks + biome minion waves, and kneels on defeat for the Persuasion Gate.
 */
export class Boss extends Phaser.Physics.Arcade.Sprite implements CombatTarget {
  declare body: Phaser.Physics.Arcade.Body;

  readonly isBoss = true;
  readonly config: BossConfig;
  readonly maxHp: number;
  readonly arenaStartX: number;

  hp: number;
  alive = true;
  engaged = false;
  contactDamage = 20;

  private stunUntil = 0;
  private shieldUntil = 0;
  private chargingUntil = 0;
  private telegraphing = false;
  private attackTimerMs = 0;
  private summonTimerMs = 0;
  private mandateTimerMs = 0;
  private direction = -1;
  private summonedMinions: ArmyEnemy[] = [];
  private shieldAura: Phaser.GameObjects.Arc;

  constructor(scene: GameScene, x: number, y: number, levelId?: string) {
    const meta = getLevelMeta(levelId ?? scene.levelDef.id);
    super(scene, x, y, meta.boss.texture, 0);

    this.config = meta.boss;
    this.maxHp = meta.boss.maxHp;
    this.hp = this.maxHp;
    this.arenaStartX = meta.arenaStartTile * GAME.TILE_SIZE;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.boss);
    this.setScale(1.15);
    this.body.setSize(40, 54);
    this.body.setOffset(12, 8);
    this.body.setCollideWorldBounds(true);

    if (this.config.id === 'thundergod') {
      this.body.setAllowGravity(false);
    }

    this.shieldAura = scene.add
      .circle(x, y, 36, 0xf59e0b, 0.16)
      .setDepth(DEPTH.boss + 1)
      .setStrokeStyle(2.5, 0xfbbf24, 0.85)
      .setVisible(false);

    this.play(`${this.config.texture}-idle`);
    this.summonTimerMs = meta.boss.summonIntervalMs * 0.65;
  }

  override destroy(fromScene?: boolean): void {
    this.shieldAura?.destroy();
    super.destroy(fromScene);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.alive) {
      this.shieldAura.setVisible(false);
      return;
    }

    const gameScene = this.scene as GameScene;
    if (gameScene.introActive) {
      this.body.setVelocityX(0);
      return;
    }

    const player = gameScene.player;
    if (!player || player.dead) return;

    if (!this.engaged) {
      if (player.x >= this.arenaStartX + 24) {
        this.engage(gameScene);
      } else {
        this.body.setVelocityX(0);
        return;
      }
    }

    const shielded = time < this.shieldUntil;
    this.shieldAura.setPosition(this.x + this.direction * 10, this.y);
    this.shieldAura.setVisible(shielded);

    if (time < this.stunUntil) {
      this.body.setVelocityX(this.body.velocity.x * 0.84);
      return;
    }

    if (this.telegraphing) {
      this.body.setVelocityX(0);
      return;
    }

    // Active Stormguard Tectonic Shield Charge
    if (time < this.chargingUntil) {
      this.body.setVelocityX(this.direction * this.config.speed * 3.1);
      this.setFlipX(this.direction > 0);
      this.play(`${this.config.texture}-attack`, true);
      return;
    }

    // Standard arena movement / Thunder God hovering
    const dx = player.x - this.x;
    if (Math.abs(dx) > 42) {
      this.direction = dx > 0 ? 1 : -1;
    }
    this.body.setVelocityX(this.direction * this.config.speed);
    this.setFlipX(this.direction > 0);
    this.play(`${this.config.texture}-move`, true);

    if (this.config.id === 'thundergod') {
      // Hover smoothly above the sanctum floor
      const targetY = 278 + Math.sin(time / 420) * 26;
      this.body.setVelocityY((targetY - this.y) * 3.2);
    } else if (
      this.body.blocked.down &&
      (this.body.blocked.left || this.body.blocked.right || player.y < this.y - 84)
    ) {
      if (Math.random() < 0.03) {
        this.body.setVelocityY(-430);
      }
    }

    // Signature Boss Attack cycle
    this.attackTimerMs += delta;
    if (this.attackTimerMs >= this.config.attackCooldownMs) {
      this.attackTimerMs = 0;
      this.executeSignatureAttack(gameScene, player.x);
    }

    // Thunder God Sky-Seal Mandate weather override
    if (this.config.id === 'thundergod') {
      this.mandateTimerMs += delta;
      if (this.mandateTimerMs >= 13000) {
        this.mandateTimerMs = 0;
        gameScene.weather.forceClear(5500);
        gameScene.burst(this.x, this.y - 32, 0xfde047, 16);
      }
    }

    // Minion Wave Spawner (1..4 biome minions)
    this.summonTimerMs += delta;
    if (this.summonTimerMs >= this.config.summonIntervalMs) {
      this.summonTimerMs = 0;
      this.summonMinionWave(gameScene);
    }
  }

  private engage(gameScene: GameScene): void {
    this.engaged = true;
    gameScene.lockArena(this.arenaStartX);
    bus.emit('boss:spawned', {
      bossId: this.config.id,
      name: this.config.name,
      rank: this.config.rank,
      hp: this.hp,
      maxHp: this.maxHp,
    });
    bus.emit('toast', {
      text: `${this.config.name} seals the arena! (${this.config.signatureAttackName})`,
    });
  }

  private executeSignatureAttack(gameScene: GameScene, playerX: number): void {
    this.telegraphing = true;
    this.direction = playerX < this.x ? -1 : 1;
    this.setFlipX(this.direction > 0);
    this.play(`${this.config.texture}-telegraph`, true);

    if (this.config.id === 'stormguard') {
      // Red/amber ground glint before Tectonic Shield Charge
      const glint = gameScene.add
        .rectangle(this.x + this.direction * 90, this.body.bottom - 4, 180, 8, 0xf59e0b, 0.75)
        .setDepth(DEPTH.effects);
      gameScene.time.delayedCall(620, () => {
        glint.destroy();
        this.telegraphing = false;
        if (!this.alive) return;
        this.chargingUntil = gameScene.time.now + 760;
        sfx.hammer();
        bus.emit('toast', { text: 'Stormguard: Tectonic Shield Charge!' });
      });
      return;
    }

    if (this.config.id === 'thunderlord') {
      // Brass spark telegraph before Copper Arc Volley along the floor
      gameScene.burst(this.x, this.y + 8, 0xfbbf24, 10);
      gameScene.time.delayedCall(520, () => {
        this.telegraphing = false;
        if (!this.alive) return;
        this.play(`${this.config.texture}-attack`, true);
        const dir = gameScene.player.x < this.x ? -1 : 1;
        const floorY = this.body.bottom - 10;
        gameScene.spawnFloorArc(this.x + dir * 24, floorY, dir * 320);
        gameScene.time.delayedCall(260, () => {
          if (this.alive) gameScene.spawnFloorArc(this.x + dir * 24, floorY, dir * 360);
        });
        sfx.thunder();
      });
      return;
    }

    if (this.config.id === 'stormlord') {
      // Swirling violet telegraph before Hurricane Vortex pull + lightning drops
      gameScene.burst(this.x, this.y, 0xc084fc, 14);
      gameScene.time.delayedCall(580, () => {
        this.telegraphing = false;
        if (!this.alive) return;
        this.play(`${this.config.texture}-attack`, true);
        gameScene.triggerHurricaneVortex(this.x, this.y);
        bus.emit('toast', { text: 'Stormlord unleashes Hurricane Vortex!' });
      });
      return;
    }

    // Thunder God: Stratospheric Judgment — 3-4 glowing warning runes before divine pillars
    gameScene.burst(this.x, this.y - 16, 0xfde047, 16);
    gameScene.time.delayedCall(480, () => {
      this.telegraphing = false;
      if (!this.alive) return;
      this.play(`${this.config.texture}-attack`, true);
      const arenaMin = this.arenaStartX + 48;
      const arenaMax = gameScene.level.widthPx - 64;
      const cols = 4;
      for (let i = 0; i < cols; i++) {
        const colX =
          i === 0
            ? Phaser.Math.Clamp(gameScene.player.x, arenaMin, arenaMax)
            : Phaser.Math.Between(arenaMin, arenaMax);
        gameScene.spawnJudgmentColumn(colX, 11 * GAME.TILE_SIZE);
      }
      bus.emit('toast', { text: 'Thunder God calls Stratospheric Judgment!' });
    });
  }

  private summonMinionWave(gameScene: GameScene): void {
    this.summonedMinions = this.summonedMinions.filter((m) => m.active && m.alive);

    const room = Math.max(0, this.config.maxActiveMinions - this.summonedMinions.length);
    const count = Math.min(this.config.minionsPerWave, room);
    if (count <= 0) return;

    const texMap: Record<BossConfig['minionType'], string> = {
      'enemy.sentry': TEX.sentry,
      'enemy.conduit': TEX.conduit,
      'enemy.ravager': TEX.ravager,
      'enemy.seraph': TEX.seraph,
    };
    const minionTex = texMap[this.config.minionType];
    const arenaMin = this.arenaStartX + 54;
    const arenaMax = gameScene.level.widthPx - 64;

    if (this.config.id === 'stormguard') {
      // Phalanx Guard: raise frontal shield for 3.2s when summoning 1 Gate Sentry
      this.shieldUntil = gameScene.time.now + 3200;
      bus.emit('boss:hp', {
        hp: this.hp,
        maxHp: this.maxHp,
        stunned: gameScene.time.now < this.stunUntil,
        shielded: true,
      });
    }

    for (let i = 0; i < count; i++) {
      let spawnX: number;
      if (this.config.id === 'thunderlord' && count === 2) {
        // Pincer Deployment on opposite sides of the arena
        spawnX = i === 0 ? arenaMin + 24 : arenaMax - 24;
      } else {
        const offset = (i - (count - 1) / 2) * 58 + (Math.random() * 20 - 10);
        spawnX = Phaser.Math.Clamp(this.x + offset, arenaMin, arenaMax);
      }
      const spawnY = 10 * GAME.TILE_SIZE;

      const minion = new ArmyEnemy(gameScene, spawnX, spawnY, {
        texture: minionTex,
        hp: 26 + this.config.minionsPerWave * 6,
        speed: 74 + this.config.minionsPerWave * 6,
        summoned: true,
      });
      this.summonedMinions.push(minion);
      gameScene.burst(spawnX, spawnY, 0xa855f7, 9);
    }

    bus.emit('toast', {
      text: `${this.config.name} deploys ${count} Dominion trooper${count > 1 ? 's' : ''}!`,
    });
  }

  takeDamage(
    amount: number,
    stunMs: number,
    knockbackX: number,
    source: 'hammer' | 'thunder' | 'ultimate' | 'stomp',
    attackerX?: number,
  ): void {
    if (!this.alive) return;
    const gameScene = this.scene as GameScene;
    if (!this.engaged) this.engage(gameScene);

    // Stormguard Phalanx Guard reduces frontal Hammer damage unless flanked or hit with Thunder
    let finalDamage = amount;
    const shielded = gameScene.time.now < this.shieldUntil;
    if (shielded && source === 'hammer' && attackerX !== undefined) {
      const attackingFromFront = (attackerX - this.x) * this.direction > 0;
      if (attackingFromFront) {
        finalDamage = Math.max(8, Math.floor(amount * 0.35));
        bus.emit('toast', {
          text: 'Shield blocked! Jump behind Stormguard or use [K] Summon Thunder!',
        });
      }
    }

    this.hp = Math.max(0, this.hp - finalDamage);
    this.stunUntil = Math.max(this.stunUntil, gameScene.time.now + stunMs);

    if (knockbackX !== 0) {
      this.body.setVelocityX(knockbackX * 0.42);
    }

    this.play(`${this.config.texture}-hurt`, true);
    this.setTint(source === 'ultimate' || source === 'thunder' ? 0x38bdf8 : 0xffffff);
    gameScene.time.delayedCall(150, () => {
      if (this.active && this.alive) {
        if (gameScene.time.now < this.stunUntil) this.setTint(0x7dd3fc);
        else this.clearTint();
        this.play(`${this.config.texture}-idle`, true);
      }
    });

    bus.emit('boss:hp', {
      hp: this.hp,
      maxHp: this.maxHp,
      stunned: gameScene.time.now < this.stunUntil,
      shielded: gameScene.time.now < this.shieldUntil,
    });

    if (this.hp <= 0) {
      this.defeat(gameScene);
    }
  }

  private defeat(gameScene: GameScene): void {
    if (!this.alive) return;
    this.alive = false;
    this.telegraphing = false;
    this.chargingUntil = 0;
    this.shieldUntil = 0;
    this.body.setVelocity(0, 0);
    this.body.checkCollision.none = true;
    this.body.setAllowGravity(true);

    // Clear active summoned minions and projectiles when boss kneels
    for (const minion of this.summonedMinions) {
      if (minion.active && minion.alive) minion.kill();
    }
    this.summonedMinions = [];

    this.clearTint();
    this.play(`${this.config.texture}-kneel`, true);

    sfx.thunder();
    gameScene.burst(this.x, this.y, 0xfef08a, 26);
    gameScene.cameras.main.shake(180, 0.008);

    bus.emit('boss:defeated', {
      bossId: this.config.id,
      levelId: gameScene.levelDef.id,
    });

    gameScene.onBossDefeated(this);
  }
}
