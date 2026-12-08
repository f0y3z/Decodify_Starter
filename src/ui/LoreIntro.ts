import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { LevelMetaConfig } from '@/types';

/**
 * Skippable Level Lore Intro Card displayed before stage combat begins.
 * Dismissed via SPACE, ENTER, ESC, or clicking `[ Skip Intro ▶ ]`.
 */
export class LoreIntroOverlay {
  private container: Phaser.GameObjects.Container;
  private dismissed = false;
  private keyHandler: (e: KeyboardEvent) => void;

  constructor(
    private scene: Phaser.Scene,
    meta: LevelMetaConfig,
    private onDismiss: () => void,
  ) {
    const backdrop = scene.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x050a14, 0.78)
      .setOrigin(0)
      .setScrollFactor(0);

    const card = scene.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 680, 290, 0x0b1324, 0.96)
      .setStrokeStyle(2, 0x38bdf8, 0.8)
      .setScrollFactor(0);

    const stageLabel = scene.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT / 2 - 110,
        `STAGE ${meta.stageNumber}  •  ${meta.title.toUpperCase()}`,
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#7dd3fc',
        },
      )
      .setOrigin(0.5)
      .setScrollFactor(0);

    const bossLabel = scene.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT / 2 - 78,
        `${meta.boss.name} — ${meta.boss.rank}`,
        {
          fontFamily: GAME.FONT,
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#fde047',
        },
      )
      .setOrigin(0.5)
      .setScrollFactor(0);

    const hierarchy = scene.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT / 2 - 48,
        meta.boss.subordinateTo === 'None'
          ? `Creator of the Sky-Seals  •  Signature: ${meta.boss.signatureAttackName}`
          : `Answers to ${meta.boss.subordinateTo}  •  Signature: ${meta.boss.signatureAttackName}`,
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: '#94a3b8',
        },
      )
      .setOrigin(0.5)
      .setScrollFactor(0);

    const briefing = scene.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 + 8, meta.loreBriefing, {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 6,
        wordWrap: { width: 600 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    const btnBg = scene.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2 + 102, 210, 38, 0x0284c7, 1)
      .setStrokeStyle(1.5, 0x7dd3fc)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.dismiss());

    const btnText = scene.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 + 102, '[ Skip Intro ▶ ]', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    const keyHint = scene.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT / 2 + 132, 'Press ENTER, SPACE, or ESC to begin', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setScrollFactor(0);

    this.container = scene.add
      .container(0, 0, [
        backdrop,
        card,
        stageLabel,
        bossLabel,
        hierarchy,
        briefing,
        btnBg,
        btnText,
        keyHint,
      ])
      .setDepth(DEPTH.overlay)
      .setScrollFactor(0);

    this.keyHandler = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.code === 'Enter' || event.code === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.dismiss();
      }
    };
    window.addEventListener('keydown', this.keyHandler, true);
  }

  dismiss(): void {
    if (this.dismissed) return;
    this.dismissed = true;
    window.removeEventListener('keydown', this.keyHandler, true);
    this.container.destroy();
    this.onDismiss();
  }

  destroy(): void {
    if (!this.dismissed) {
      this.dismissed = true;
      window.removeEventListener('keydown', this.keyHandler, true);
      this.container.destroy();
    }
  }
}
