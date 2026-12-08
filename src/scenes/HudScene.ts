import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { getLevelMeta } from '@/config/levels';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { SKILL_COSTS, SKILL_COOLDOWNS_MS } from '@/entities/ThunderMonkey';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { TouchControls } from '@/ui/TouchControls';
import type { WeatherMode } from '@/types';

interface SkillSlotUI {
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  status: Phaser.GameObjects.Text;
}

/**
 * v2 Heads-up display:
 * - Top bar (`0..58px`) with dynamic HP bar, Power Flash bar, Weather Badge, Seals, Score
 * - Top Subtitle / Toast Zone (`64..96px`) directly beneath HUD bar
 * - Compact Bottom Skill Bar (`y = 516px`) + Boss HP Bar on bottom-right so playfield stays open
 */
export class HudScene extends Phaser.Scene {
  private hpBg!: Phaser.GameObjects.Rectangle;
  private hpFill!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;

  private powerBg!: Phaser.GameObjects.Rectangle;
  private powerFill!: Phaser.GameObjects.Rectangle;
  private powerText!: Phaser.GameObjects.Text;

  private weatherBg!: Phaser.GameObjects.Rectangle;
  private weatherText!: Phaser.GameObjects.Text;
  private weatherBar!: Phaser.GameObjects.Rectangle;

  private scoreText!: Phaser.GameObjects.Text;
  private sealsText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;

  private skillSlots!: {
    hammer: SkillSlotUI;
    thunder: SkillSlotUI;
    ultimate: SkillSlotUI;
  };

  private bossContainer!: Phaser.GameObjects.Container;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossHpFill!: Phaser.GameObjects.Rectangle;
  private bossHpText!: Phaser.GameObjects.Text;

  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const meta = getLevelMeta(this.levelId);

    // Top HUD Backdrop
    this.add
      .rectangle(0, 0, GAME.WIDTH, 58, 0x09101d, 0.78)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    // HP Bar
    this.add
      .text(14, 11, 'HP', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fda4af',
      })
      .setDepth(DEPTH.hud);

    this.hpBg = this.add
      .rectangle(40, 11, gameState.maxHp, 14, 0x1e293b)
      .setOrigin(0)
      .setStrokeStyle(1, 0x475569)
      .setDepth(DEPTH.hud);
    this.hpFill = this.add
      .rectangle(41, 12, gameState.maxHp - 2, 12, 0x22c55e)
      .setOrigin(0)
      .setDepth(DEPTH.hud);
    this.hpText = this.add
      .text(46, 18, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud + 1);

    // Power Flash Bar
    this.add.image(24, 41, TEX.coin).setScale(0.75).setDepth(DEPTH.hud);
    this.powerBg = this.add
      .rectangle(40, 34, 110, 14, 0x1e293b)
      .setOrigin(0)
      .setStrokeStyle(1, 0x475569)
      .setDepth(DEPTH.hud);
    this.powerFill = this.add
      .rectangle(41, 35, 108, 12, 0x38bdf8)
      .setOrigin(0)
      .setDepth(DEPTH.hud);
    this.powerText = this.add
      .text(158, 41, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#bae6fd',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Center Stage Title & Seals
    this.add
      .text(GAME.WIDTH / 2, 16, `${level?.id ?? ''} ${level?.name ?? meta.title}`, {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.sealsText = this.add
      .text(GAME.WIDTH / 2, 37, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    // Bold Weather Badge (top right-center)
    this.weatherBg = this.add
      .rectangle(GAME.WIDTH - 224, 29, 204, 38, 0x1e293b, 0.94)
      .setStrokeStyle(1.5, 0x64748b)
      .setDepth(DEPTH.hud);
    this.weatherText = this.add
      .text(GAME.WIDTH - 224, 22, '☀ CLEAR SKY', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fde68a',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1);
    this.weatherBar = this.add
      .rectangle(GAME.WIDTH - 318, 39, 188, 4, 0xfbbf24)
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud + 1);

    // Score & Pause button
    this.scoreText = this.add
      .text(GAME.WIDTH - 48, 29, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#dbe7ff',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 22, 29, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // Top Subtitle / Toast Pill Zone (y = 66..94px directly beneath top HUD!)
    this.toast = this.add
      .text(GAME.WIDTH / 2, 78, '', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        color: '#f8fafc',
        backgroundColor: '#09101de6',
        padding: { x: 16, y: 6 },
        align: 'center',
        wordWrap: { width: 720 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 5)
      .setAlpha(0);

    // Bottom Skill Bar (compact left)
    this.skillSlots = {
      hammer: this.createSkillSlot(92, GAME.HEIGHT - 22, '[J] Hammer', '1⚡', () =>
        input.queueSkill('hammer'),
      ),
      thunder: this.createSkillSlot(252, GAME.HEIGHT - 22, '[K] Thunder', '3⚡', () =>
        input.queueSkill('thunder'),
      ),
      ultimate: this.createSkillSlot(418, GAME.HEIGHT - 22, '[L] Sky Ult', 'CLOUDY', () =>
        input.queueSkill('ultimate'),
      ),
    };

    // Boss HP Bar (compact bottom-right so playfield stays completely open)
    this.createBossBar();

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('hp:changed', () => this.refreshStats()),
      bus.on('power:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('seals:changed', () => this.refreshStats()),
      bus.on('weather:changed', (payload) => this.updateWeather(payload)),
      bus.on('skills:changed', (payload) => this.updateSkills(payload)),
      bus.on('boss:spawned', ({ name, rank, hp, maxHp }) => this.showBossBar(name, rank, hp, maxHp)),
      bus.on('boss:hp', ({ hp, maxHp, stunned, shielded }) =>
        this.updateBossBar(hp, maxHp, stunned, shielded),
      ),
      bus.on('boss:defeated', () => this.bossContainer.setVisible(false)),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    );

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private createSkillSlot(
    x: number,
    y: number,
    title: string,
    costLabel: string,
    onClick: () => void,
  ): SkillSlotUI {
    const bg = this.add
      .rectangle(x, y, 150, 30, 0x0f172a, 0.88)
      .setStrokeStyle(1.5, 0x38bdf8, 0.65)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', onClick);

    const label = this.add
      .text(x - 66, y, title, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud + 1);

    const status = this.add
      .text(x + 66, y, costLabel, {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#38bdf8',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud + 1);

    return { bg, label, status };
  }

  private createBossBar(): void {
    const cx = GAME.WIDTH - 222;
    const cy = GAME.HEIGHT - 22;

    const panel = this.add
      .rectangle(cx, cy, 412, 32, 0x0f172a, 0.9)
      .setStrokeStyle(1.5, 0xf43f5e, 0.85);
    this.bossNameText = this.add
      .text(cx - 196, cy - 8, 'BOSS', {
        fontFamily: GAME.FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fecdd3',
      })
      .setOrigin(0, 0.5);

    const barBg = this.add.rectangle(cx - 196, cy + 7, 392, 8, 0x1e293b).setOrigin(0, 0.5);
    this.bossHpFill = this.add
      .rectangle(cx - 195, cy + 7, 390, 6, 0xf43f5e)
      .setOrigin(0, 0.5);
    this.bossHpText = this.add
      .text(cx + 196, cy - 8, '', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#fda4af',
      })
      .setOrigin(1, 0.5);

    this.bossContainer = this.add
      .container(0, 0, [panel, this.bossNameText, barBg, this.bossHpFill, this.bossHpText])
      .setDepth(DEPTH.hud)
      .setVisible(false);
  }

  private showBossBar(name: string, rank: string, hp: number, maxHp: number): void {
    this.bossNameText.setText(`${name.toUpperCase()} — ${rank}`);
    this.updateBossBar(hp, maxHp, false, false);
    this.bossContainer.setVisible(true);
  }

  private updateBossBar(
    hp: number,
    maxHp: number,
    stunned: boolean,
    shielded = false,
  ): void {
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    this.bossHpFill.setSize(Math.max(0, 390 * ratio), 6);
    this.bossHpFill.setFillStyle(stunned ? 0x38bdf8 : shielded ? 0xf59e0b : 0xf43f5e);
    const status = stunned ? 'STUNNED • ' : shielded ? 'SHIELDED • ' : '';
    this.bossHpText.setText(`${status}${hp}/${maxHp}`);
  }

  private refreshStats(): void {
    const barWidth = Math.min(230, Math.max(96, gameState.maxHp));
    this.hpBg.setSize(barWidth, 14);
    const hpRatio = gameState.maxHp > 0 ? Math.max(0, gameState.hp / gameState.maxHp) : 0;
    this.hpFill.setSize(Math.max(0, (barWidth - 2) * hpRatio), 12);
    this.hpFill.setFillStyle(hpRatio > 0.35 ? 0x22c55e : 0xef4444);
    this.hpText.setText(`${gameState.hp}/${gameState.maxHp}`);

    const powerWidth = Math.min(165, 80 + gameState.maxPower * 3);
    this.powerBg.setSize(powerWidth, 14);
    const powerRatio =
      gameState.maxPower > 0 ? Math.max(0, gameState.power / gameState.maxPower) : 0;
    this.powerFill.setSize(Math.max(0, (powerWidth - 2) * powerRatio), 12);
    this.powerText.setX(48 + powerWidth);
    this.powerText.setText(
      `⚡${gameState.power}/${gameState.maxPower} (+${gameState.powerPerKill}/kill)`,
    );

    const held = gameState.sealsYielded.length;
    const pips = '◆'.repeat(held) + '◇'.repeat(Math.max(0, 4 - held));
    this.sealsText.setText(`SKY-SEALS ${pips} (${held}/4)`);

    this.scoreText.setText(`PTS ${gameState.score}`);
  }

  private updateWeather(payload: {
    mode: WeatherMode;
    remainingMs: number;
    totalMs: number;
    lockedByBoss?: boolean;
  }): void {
    const secs = (payload.remainingMs / 1000).toFixed(1);
    const ratio =
      payload.totalMs > 0 ? Math.max(0, Math.min(1, payload.remainingMs / payload.totalMs)) : 0;

    if (payload.mode === 'locked_clear' || payload.lockedByBoss) {
      this.weatherBg.setFillStyle(0x450a0a, 0.94);
      this.weatherBg.setStrokeStyle(1.5, 0xf87171);
      this.weatherText.setText(`🔒 SEAL LOCKED CLEAR ${secs}s`);
      this.weatherText.setColor('#fecaca');
      this.weatherBar.setSize(188 * ratio, 4);
      this.weatherBar.setFillStyle(0xf87171);
      return;
    }

    if (payload.mode === 'cloudy') {
      this.weatherBg.setFillStyle(0x0c4a6e, 0.96);
      this.weatherBg.setStrokeStyle(2, 0x38bdf8);
      this.weatherText.setText(`☁ CLOUDY — ULT READY ${secs}s`);
      this.weatherText.setColor('#7dd3fc');
      this.weatherBar.setSize(188 * ratio, 4);
      this.weatherBar.setFillStyle(0x38bdf8);
      return;
    }

    if (payload.mode === 'gathering') {
      this.weatherBg.setFillStyle(0x1e293b, 0.94);
      this.weatherBg.setStrokeStyle(1.5, 0x7dd3fc);
      this.weatherText.setText(`☁ GATHERING CLOUDS ${secs}s`);
      this.weatherText.setColor('#bae6fd');
      this.weatherBar.setSize(188 * ratio, 4);
      this.weatherBar.setFillStyle(0x7dd3fc);
      return;
    }

    this.weatherBg.setFillStyle(0x1e293b, 0.92);
    this.weatherBg.setStrokeStyle(1.5, 0xfbbf24);
    this.weatherText.setText(`☀ CLEAR SKY ${secs}s`);
    this.weatherText.setColor('#fde68a');
    this.weatherBar.setSize(188 * ratio, 4);
    this.weatherBar.setFillStyle(0xfbbf24);
  }

  private updateSkills(payload: {
    hammerCooldownMs: number;
    thunderCooldownMs: number;
    ultimateCooldownMs: number;
    power: number;
    isCloudy: boolean;
    lockedByBoss?: boolean;
  }): void {
    this.styleSkill(
      this.skillSlots.hammer,
      payload.power >= SKILL_COSTS.hammer,
      payload.hammerCooldownMs,
      SKILL_COOLDOWNS_MS.hammer,
      '1⚡',
    );
    this.styleSkill(
      this.skillSlots.thunder,
      payload.power >= SKILL_COSTS.thunder,
      payload.thunderCooldownMs,
      SKILL_COOLDOWNS_MS.thunder,
      '3⚡',
    );
    this.styleSkill(
      this.skillSlots.ultimate,
      payload.isCloudy && !payload.lockedByBoss,
      payload.ultimateCooldownMs,
      SKILL_COOLDOWNS_MS.ultimate,
      payload.lockedByBoss ? 'LOCKED' : payload.isCloudy ? 'READY!' : 'NEED ☁',
    );
  }

  private styleSkill(
    slot: SkillSlotUI,
    hasResource: boolean,
    cooldownMs: number,
    _maxCdMs: number,
    readyLabel: string,
  ): void {
    const ready = hasResource && cooldownMs <= 0;
    slot.bg.setFillStyle(ready ? 0x0c4a6e : 0x0f172a, ready ? 0.92 : 0.72);
    slot.bg.setStrokeStyle(1.5, ready ? 0x38bdf8 : 0x334155, ready ? 1 : 0.5);
    slot.label.setColor(ready ? '#ffffff' : '#64748b');

    if (cooldownMs > 0) {
      slot.status.setText(`${(cooldownMs / 1000).toFixed(1)}s`);
      slot.status.setColor('#fbbf24');
    } else {
      slot.status.setText(readyLabel);
      slot.status.setColor(hasResource ? '#38bdf8' : '#f87171');
    }
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 160,
      onComplete: () => {
        this.time.delayedCall(3400, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 350 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
