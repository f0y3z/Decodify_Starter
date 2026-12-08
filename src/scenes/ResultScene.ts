import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/** End-of-level, Seal Blessing summary, True Ending, or Game Over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const trueEnding = Boolean(data.trueEnding && complete);
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    const bgColor = trueEnding ? 0x0b1f33 : complete ? 0x10251c : 0x26141a;

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, bgColor, 0.95)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    const heading = trueEnding
      ? 'THE SKY IS UNCHAINED!'
      : complete
        ? 'SKY-SEAL SHATTERED'
        : 'DEFEATED IN THE STORM';

    this.add
      .text(GAME.WIDTH / 2, 92, heading, {
        fontFamily: GAME.FONT,
        fontSize: trueEnding ? '44px' : '48px',
        fontStyle: 'bold',
        color: trueEnding ? '#fde047' : complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(
        GAME.WIDTH / 2,
        144,
        trueEnding
          ? 'The Master Sky-Seal breaks. Living lightning returns freely to the earth.'
          : `${level?.name ?? data.levelId}${data.sealYielded ? `  •  ${data.sealYielded}` : ''}`,
        {
          fontFamily: GAME.FONT,
          fontSize: '17px',
          color: '#eaf3ff',
          align: 'center',
          wordWrap: { width: 760 },
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const lines = complete
      ? [
          `Power Flash Collected   ${data.coins}`,
          `Score                   ${data.score}`,
          `Thunder Monkey Stats    ${gameState.maxHp} Max HP  ·  ${gameState.maxPower} Max Power  ·  +${gameState.powerPerKill}/kill`,
          `Seals Yielded           ${gameState.sealsYielded.length}/4 (${gameState.sealsYielded.join(', ') || 'none'})`,
        ]
      : [`Power Flash Collected   ${data.coins}`, `Score                   ${data.score}`];

    if (data.rewardLabel && complete) {
      lines.push(`Seal Blessing           ${data.rewardLabel}`);
    }

    this.add
      .text(GAME.WIDTH / 2, 200, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#dbe7ff',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && best) {
      this.add
        .text(
          GAME.WIDTH / 2,
          328,
          `Stage Best: ${best.coins}⚡  ·  ${best.score} pts`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 392, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, 452, 'Replay this stage', { onClick: () => this.retry() });
    } else {
      new Button(this, GAME.WIDTH / 2, 392, complete ? 'Return to Sky-Seal Select' : 'Try again', {
        primary: !complete || trueEnding,
        onClick: () => (complete ? this.toSelect() : this.retry()),
      });
      new Button(this, GAME.WIDTH / 2, 452, 'Level select', { onClick: () => this.toSelect() });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 26,
        complete && next
          ? 'ENTER  next      R  retry      ESC  level select'
          : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
