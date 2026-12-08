import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { getLevelMeta } from '@/config/levels';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createPlayer } from '@/content/player';
import { sfx } from '@/core/audio';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { ArmyEnemy } from '@/entities/ArmyEnemy';
import type { Boss } from '@/entities/Boss';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Spring } from '@/entities/Spring';
import type { CombatArenaScene, CombatTarget, ThunderMonkey } from '@/entities/ThunderMonkey';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { WeatherSystem } from '@/systems/WeatherSystem';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  bosses: Phaser.Physics.Arcade.Group;
  orbs: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * Main gameplay scene: builds the stage, runs the dynamic WeatherSystem,
 * executes Thunder Monkey combat, manages Boss wave encounters,
 * and opens the LLM Persuasion Gate upon Boss defeat.
 */
export class GameScene extends Phaser.Scene implements CombatArenaScene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: ThunderMonkey;
  levelDef!: LevelDef;
  weather!: WeatherSystem;
  boss?: Boss;

  private finished = false;
  private dying = false;
  private bossCleared = false;
  private lastSafePos = { x: 0, y: 0 };
  private tuning?: TuningPanel;
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.bossCleared = false;
    this.boss = undefined;
    this.platformPrev.clear();
    gameState.startLevel(def.id);
    input.setLocked(false);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    const meta = getLevelMeta(def.id);
    this.weather = new WeatherSystem(this, meta.weather);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      bosses: this.physics.add.group(),
      orbs: this.physics.add.group({ allowGravity: false }),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    const spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.lastSafePos = { x: spawn.x, y: spawn.y };
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.weather?.destroy();
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  registerBoss(boss: Boss): void {
    this.boss = boss;
    this.groups.bosses.add(boss);
  }

  getCombatTargets(): CombatTarget[] {
    const targets: CombatTarget[] = [];
    for (const child of this.groups.enemies.getChildren()) {
      const enemy = child as unknown as CombatTarget;
      if (enemy.alive) targets.push(enemy);
    }
    if (this.boss && this.boss.alive) {
      targets.push(this.boss);
    }
    return targets;
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    this.weather.update(delta);
    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.body.blocked.down && this.level.isSolidAt(this.player.x, this.player.body.bottom + 8)) {
      this.lastSafePos = { x: this.player.x, y: this.player.y - 6 };
    }

    if (this.player.y > this.level.heightPx + 120) {
      this.handlePitFall();
    }
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.collider(this.groups.bosses, this.level.solids);
    this.physics.add.collider(this.groups.bosses, this.level.oneways);

    this.physics.add.collider(this.groups.orbs, this.level.solids, (orb) => {
      this.burst((orb as Phaser.GameObjects.Sprite).x, (orb as Phaser.GameObjects.Sprite).y, 0xfb7185, 5);
      orb.destroy();
    });

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handlePowerPickup(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.bosses, (_p, object) => {
      this.handleBossContact(object as Boss);
    });

    this.physics.add.overlap(this.player, this.groups.orbs, (_p, object) => {
      const orb = object as Phaser.Physics.Arcade.Image;
      const fromX = orb.x;
      this.burst(orb.x, orb.y, 0xfb7185, 6);
      orb.destroy();
      this.applyPlayerDamage(16, fromX);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.applyPlayerDamage(25, this.player.x + 10);
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        if (this.boss && this.boss.alive) {
          bus.emit('toast', {
            text: `Defeat ${this.boss.config.name} first to confront the Sky-Seal!`,
          });
          return;
        }
        if (this.bossCleared) {
          this.openPersuasionGate();
          return;
        }
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  spawnBossOrb(x: number, y: number, vx: number, vy: number): void {
    const orb = this.physics.add.image(x, y, TEX.orb).setDepth(DEPTH.effects);
    this.groups.orbs.add(orb);
    const body = orb.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(6, 2, 2);
    body.setVelocity(vx, vy);

    this.time.delayedCall(2800, () => {
      if (orb.active) orb.destroy();
    });
  }

  private handlePowerPickup(pickup: Coin): void {
    if (!pickup.collect()) return;
    sfx.pickup();
    gameState.addPowerFlash(1);
    this.burst(pickup.x, pickup.y, 0x38bdf8, 8);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      player.bounce();
      if (enemy instanceof ArmyEnemy) {
        enemy.takeDamage(20, 260, 0, 'stomp');
      } else {
        enemy.kill();
        gameState.gainPower(gameState.powerPerKill);
        gameState.addScore(enemy.points);
      }
      this.burst(enemy.x, enemy.y, 0x38bdf8, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    const dmg = enemy instanceof ArmyEnemy ? enemy.contactDamage : 16;
    this.applyPlayerDamage(dmg, enemy.x);
  }

  private handleBossContact(boss: Boss): void {
    if (!boss.alive) return;
    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= boss.body.top + 20;
    if (stomping) {
      player.bounce();
      boss.takeDamage(15, 160, 0, 'stomp');
      this.burst(boss.x, boss.body.top, 0xfef08a, 8);
      return;
    }
    this.applyPlayerDamage(boss.contactDamage, boss.x);
  }

  private handlePitFall(): void {
    const alive = gameState.damageHp(35);
    sfx.hurt();
    if (!alive) {
      this.killPlayer();
      return;
    }
    this.player.body.reset(this.lastSafePos.x, this.lastSafePos.y);
    this.cameras.main.shake(110, 0.006);
    bus.emit('toast', { text: 'Fell into the abyss! -35 HP' });
  }

  private applyPlayerDamage(amount: number, fromX: number): void {
    if (!this.player.hurt(fromX, this.time.now)) return;
    sfx.hurt();
    this.burst(this.player.x, this.player.y, 0xff6b6b, 6);
    this.cameras.main.shake(80, 0.005);

    const alive = gameState.damageHp(amount);
    if (!alive) {
      this.killPlayer();
    }
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    sfx.jump();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  onBossDefeated(boss: Boss): void {
    if (this.finished || this.bossCleared) return;
    this.bossCleared = true;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.groups.orbs.clear(true, true);

    bus.emit('toast', {
      text: `${boss.config.name} defeated! Now shatter their conviction to open the Sky-Seal...`,
    });

    this.time.delayedCall(900, () => this.openPersuasionGate());
  }

  private openPersuasionGate(): void {
    const meta = getLevelMeta(this.levelDef.id);
    input.setLocked(true);
    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.PERSUASION, {
      levelId: this.levelDef.id,
      boss: meta.boss,
    });
  }

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
