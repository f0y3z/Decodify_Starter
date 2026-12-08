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
 * Heads-up display, running as a parallel scene above GameScene.
 * Renders Thunder Monkey's dynamic HP bar, Power Flash meter, Weather status,
 * skill cooldown slots, Sky-Seal pips, and active Boss HP bar.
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
      .rectangle(0, 0, GAME.WIDTH, 60, 0x09101d, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    // HP Bar (width scales with maxHp blessings!)
    this.add
      .text(14, 12, 'HP', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fda4af',
      })
      .setDepth(DEPTH.hud);

    this.hpBg = this.add
      .rectangle(40, 12, gameState.maxHp, 14, 0x1e293b)
      .setOrigin(0)
      .setStrokeStyle(1, 0x475569)
      .setDepth(DEPTH.hud);
    this.hpFill = this.add
      .rectangle(41, 13, gameState.maxHp - 2, 12, 0xef4444)
      .setOrigin(0)
      .setDepth(DEPTH.hud);
    this.hpText = this.add
      .text(46, 19, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud + 1);

    // Power Flash Bar
    this.add.image(24, 42, TEX.coin).setScale(0.75).setDepth(DEPTH.hud);
    this.powerBg = this.add
      .rectangle(40, 35, 110, 14, 0x1e293b)
      .setOrigin(0)
      .setStrokeStyle(1, 0x475569)
      .setDepth(DEPTH.hud);
    this.powerFill = this.add
      .rectangle(41, 36, 108, 12, 0x38bdf8)
      .setOrigin(0)
      .setDepth(DEPTH.hud);
    this.powerText = this.add
      .text(158, 42, '', {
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
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.sealsText = this.add
      .text(GAME.WIDTH / 2, 38, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    // Weather Pill (top right-center)
    this.weatherBg = this.add
      .rectangle(GAME.WIDTH - 220, 30, 146, 36, 0x1e293b, 0.92)
      .setStrokeStyle(1.5, 0x64748b)
      .setDepth(DEPTH.hud);
    this.weatherText = this.add
      .text(GAME.WIDTH - 220, 24, 'CLEAR', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fde68a',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1);
    this.weatherBar = this.add
      .rectangle(GAME.WIDTH - 285, 40, 130, 4, 0xfbbf24)
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud + 1);

    // Score & Pause button
    this.scoreText = this.add
      .text(GAME.WIDTH - 52, 22, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dbe7ff',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 24, 28, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // Bottom Skill Bar
    this.skillSlots = {
      hammer: this.createSkillSlot(115, GAME.HEIGHT - 26, '[J] Hammer', '1⚡', () =>
        input.queueSkill('hammer'),
      ),
      thunder: this.createSkillSlot(285, GAME.HEIGHT - 26, '[K] Thunder', '3⚡', () =>
        input.queueSkill('thunder'),
      ),
      ultimate: this.createSkillSlot(465, GAME.HEIGHT - 26, '[L] Sky Ult', 'CLOUDY', () =>
        input.queueSkill('ultimate'),
      ),
    };

    // Boss HP Bar (hidden until boss awakens)
    this.createBossBar();

    // Toast banner
    this.toast = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 78, '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: '#0b1220dd',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 5)
      .setAlpha(0);

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('hp:changed', () => this.refreshStats()),
      bus.on('power:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('seals:changed', () => this.refreshStats()),
      bus.on('weather:changed', (payload) => this.updateWeather(payload)),
      bus.on('skills:changed', (payload) => this.updateSkills(payload)),
      bus.on('boss:spawned', ({ name, rank, hp, maxHp }) => this.showBossBar(name, rank, hp, maxHp)),
      bus.on('boss:hp', ({ hp, maxHp, stunned }) => this.updateBossBar(hp, maxHp, stunned)),
      bus.on('boss:defeated', () => this.bossContainer.setVisible(false)),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(350, () => this.showToast(level.hint ?? ''));
    }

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
      .rectangle(x, y, 156, 34, 0x0f172a, 0.86)
      .setStrokeStyle(1.5, 0x38bdf8, 0.65)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', onClick);

    const label = this.add
      .text(x - 68, y, title, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud + 1);

    const status = this.add
      .text(x + 68, y, costLabel, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#38bdf8',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud + 1);

    return { bg, label, status };
  }

  private createBossBar(): void {
    const panel = this.add
      .rectangle(GAME.WIDTH / 2, 82, 420, 34, 0x0f172a, 0.86)
      .setStrokeStyle(1.5, 0xf43f5e, 0.8);
    this.bossNameText = this.add
      .text(GAME.WIDTH / 2 - 200, 72, 'BOSS', {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fecdd3',
      })
      .setOrigin(0, 0.5);

    const barBg = this.add.rectangle(GAME.WIDTH / 2 - 200, 88, 400, 10, 0x1e293b).setOrigin(0, 0.5);
    this.bossHpFill = this.add
      .rectangle(GAME.WIDTH / 2 - 199, 88, 398, 8, 0xf43f5e)
      .setOrigin(0, 0.5);
    this.bossHpText = this.add
      .text(GAME.WIDTH / 2 + 200, 72, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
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
    this.updateBossBar(hp, maxHp, false);
    this.bossContainer.setVisible(true);
  }

  private updateBossBar(hp: number, maxHp: number, stunned: boolean): void {
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    this.bossHpFill.setSize(Math.max(0, 398 * ratio), 8);
    this.bossHpFill.setFillStyle(stunned ? 0x38bdf8 : 0xf43f5e);
    this.bossHpText.setText(stunned ? `STUNNED • ${hp}/${maxHp}` : `${hp}/${maxHp}`);
  }

  private refreshStats(): void {
    const barWidth = Math.min(240, Math.max(96, gameState.maxHp));
    this.hpBg.setSize(barWidth, 14);
    const hpRatio = gameState.maxHp > 0 ? Math.max(0, gameState.hp / gameState.maxHp) : 0;
    this.hpFill.setSize(Math.max(0, (barWidth - 2) * hpRatio), 12);
    this.hpFill.setFillStyle(hpRatio > 0.35 ? 0x22c55e : 0xef4444);
    this.hpText.setText(`${gameState.hp}/${gameState.maxHp}`);

    const powerWidth = Math.min(180, 80 + gameState.maxPower * 3);
    this.powerBg.setSize(powerWidth, 14);
    const powerRatio =
      gameState.maxPower > 0 ? Math.max(0, gameState.power / gameState.maxPower) : 0;
    this.powerFill.setSize(Math.max(0, (powerWidth - 2) * powerRatio), 12);
    this.powerText.setX(48 + powerWidth);
    this.powerText.setText(
      `⚡${gameState.power}/${gameState.maxPower} (+${gameState.powerPerKill}/kill)`,
    );

    const totalSeals = 4;
    const held = gameState.sealsYielded.length;
    const pips = '◆'.repeat(held) + '◇'.repeat(Math.max(0, totalSeals - held));
    this.sealsText.setText(`SKY-SEALS ${pips} (${held}/4)`);

    this.scoreText.setText(`SCORE ${gameState.score}`);
  }

  private updateWeather(payload: { mode: WeatherMode; remainingMs: number; totalMs: number }): void {
    const isCloudy = payload.mode === 'cloudy';
    const secs = (payload.remainingMs / 1000).toFixed(1);
    const ratio = payload.totalMs > 0 ? Math.max(0, Math.min(1, payload.remainingMs / payload.totalMs)) : 0;

    this.weatherBg.setFillStyle(isCloudy ? 0x0c4a6e : 0x1e293b, 0.94);
    this.weatherBg.setStrokeStyle(1.5, isCloudy ? 0x38bdf8 : 0xfbbf24);
    this.weatherText.setText(isCloudy ? `⛈ CLOUDY ${secs}s` : `☀ CLEAR ${secs}s`);
    this.weatherText.setColor(isCloudy ? '#7dd3fc' : '#fde68a');
    this.weatherBar.setSize(130 * ratio, 4);
    this.weatherBar.setFillStyle(isCloudy ? 0x38bdf8 : 0xfbbf24);
  }

  private updateSkills(payload: {
    hammerCooldownMs: number;
    thunderCooldownMs: number;
    ultimateCooldownMs: number;
    power: number;
    isCloudy: boolean;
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
      payload.isCloudy,
      payload.ultimateCooldownMs,
      SKILL_COOLDOWNS_MS.ultimate,
      payload.isCloudy ? 'READY!' : 'NEED ⛈',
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
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(3800, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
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
