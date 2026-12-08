import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { getLevelMeta } from '@/config/levels';
import { sfx } from '@/core/audio';
import { nextLevel } from '@/levels/worlds';
import { CONVINCE_THRESHOLD, sendPersuasionTurn } from '@/services/llmService';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { BossConfig, PersuasionTurn, RunResult } from '@/types';

interface PersuasionSceneData {
  levelId: string;
  boss?: BossConfig;
}

const MAX_TURNS = 5;

/**
 * Post-Boss LLM Persuasion Gate.
 * Thunder Monkey must dismantle each commander's conviction through dialogue
 * to shatter their Sky-Seal and claim its permanent Seal Blessing.
 */
export class PersuasionScene extends Phaser.Scene {
  private levelId = '1-1';
  private boss!: BossConfig;
  private history: PersuasionTurn[] = [];
  private score = 20;
  private turn = 0;
  private busy = false;
  private resolved: 'pending' | 'convinced' | 'failed' = 'pending';
  private sourceLabel = 'Awaiting argument';

  private overlayRoot?: HTMLDivElement;
  private resizeListener?: () => void;

  constructor() {
    super(SCENES.PERSUASION);
  }

  create(data: PersuasionSceneData): void {
    this.levelId = data.levelId ?? gameState.currentLevelId ?? '1-1';
    const meta = getLevelMeta(this.levelId);
    this.boss = data.boss ?? meta.boss;

    this.score = 20;
    this.turn = 0;
    this.busy = false;
    this.resolved = 'pending';
    this.sourceLabel = 'Ready (Live LLM or Offline Chronicle)';
    this.history = [{ role: 'boss', text: this.boss.openingLine }];

    input.setLocked(true);

    // Phaser dark storm backdrop + subtle boss sprite aura
    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x070d1a, 0.96)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .circle(GAME.WIDTH / 2, 110, 140, 0x38bdf8, 0.08)
      .setDepth(DEPTH.hills);

    this.createDomOverlay();

    this.events.once('shutdown', () => this.cleanupOverlay());
    this.events.once('destroy', () => this.cleanupOverlay());
  }

  private createDomOverlay(): void {
    this.cleanupOverlay();

    const root = document.createElement('div');
    root.id = 'persuasion-overlay';
    root.style.position = 'fixed';
    root.style.zIndex = '50';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.boxSizing = 'border-box';
    root.style.padding = '16px 20px';
    root.style.background = 'linear-gradient(180deg, rgba(11,19,36,0.95) 0%, rgba(7,12,24,0.98) 100%)';
    root.style.border = '2px solid rgba(56, 189, 248, 0.45)';
    root.style.borderRadius = '12px';
    root.style.boxShadow = '0 20px 50px rgba(0, 0, 0, 0.65)';
    root.style.color = '#f1f5f9';
    root.style.fontFamily = 'system-ui, -apple-system, Segoe UI, sans-serif';
    root.style.overflow = 'hidden';

    document.body.appendChild(root);
    this.overlayRoot = root;

    const syncBounds = () => {
      if (!this.overlayRoot) return;
      const canvas = this.game.canvas;
      const rect = canvas.getBoundingClientRect();
      const padX = Math.max(12, rect.width * 0.04);
      const padY = Math.max(10, rect.height * 0.035);
      this.overlayRoot.style.left = `${rect.left + padX}px`;
      this.overlayRoot.style.top = `${rect.top + padY}px`;
      this.overlayRoot.style.width = `${Math.max(300, rect.width - padX * 2)}px`;
      this.overlayRoot.style.height = `${Math.max(260, rect.height - padY * 2)}px`;
    };

    syncBounds();
    this.resizeListener = syncBounds;
    window.addEventListener('resize', syncBounds);

    this.renderOverlay();
  }

  private cleanupOverlay(): void {
    if (this.resizeListener) {
      window.removeEventListener('resize', this.resizeListener);
      this.resizeListener = undefined;
    }
    if (this.overlayRoot) {
      this.overlayRoot.remove();
      this.overlayRoot = undefined;
    }
  }

  private renderOverlay(): void {
    const root = this.overlayRoot;
    if (!root) return;

    root.innerHTML = '';

    // Header: Boss info, Theme, Trust Meter, Turn counter
    const header = document.createElement('div');
    header.style.display = 'flex';
    header.style.justifyContent = 'space-between';
    header.style.alignItems = 'center';
    header.style.gap = '12px';
    header.style.borderBottom = '1px solid rgba(148, 163, 184, 0.25)';
    header.style.paddingBottom = '10px';
    header.style.marginBottom = '10px';

    const titleWrap = document.createElement('div');
    const title = document.createElement('div');
    title.textContent = `SKY-SEAL PERSUASION GATE • ${this.boss.name.toUpperCase()}`;
    title.style.fontSize = '16px';
    title.style.fontWeight = '800';
    title.style.color = '#7dd3fc';

    const sub = document.createElement('div');
    sub.textContent = `${this.boss.rank} • Theme: ${this.boss.persuasionTheme}`;
    sub.style.fontSize = '12px';
    sub.style.color = '#cbd5e1';
    sub.style.marginTop = '2px';

    titleWrap.appendChild(title);
    titleWrap.appendChild(sub);

    const meterWrap = document.createElement('div');
    meterWrap.style.minWidth = '220px';
    meterWrap.style.textAlign = 'right';

    const meterLabel = document.createElement('div');
    meterLabel.textContent = `Conviction ${this.score}% / ${CONVINCE_THRESHOLD}%  •  Turn ${this.turn}/${MAX_TURNS}`;
    meterLabel.style.fontSize = '12px';
    meterLabel.style.fontFamily = 'ui-monospace, monospace';
    meterLabel.style.color = this.score >= CONVINCE_THRESHOLD ? '#86efac' : '#fde68a';

    const barOuter = document.createElement('div');
    barOuter.style.height = '8px';
    barOuter.style.background = '#1e293b';
    barOuter.style.borderRadius = '999px';
    barOuter.style.overflow = 'hidden';
    barOuter.style.marginTop = '5px';

    const barInner = document.createElement('div');
    barInner.style.height = '100%';
    barInner.style.width = `${Math.min(100, Math.max(0, this.score))}%`;
    barInner.style.background =
      this.score >= CONVINCE_THRESHOLD
        ? '#22c55e'
        : 'linear-gradient(90deg, #38bdf8 0%, #fbbf24 100%)';
    barInner.style.transition = 'width 240ms ease';
    barOuter.appendChild(barInner);

    const modeBadge = document.createElement('div');
    modeBadge.textContent = this.sourceLabel;
    modeBadge.style.fontSize = '10px';
    modeBadge.style.color = '#94a3b8';
    modeBadge.style.marginTop = '3px';

    meterWrap.appendChild(meterLabel);
    meterWrap.appendChild(barOuter);
    meterWrap.appendChild(modeBadge);

    header.appendChild(titleWrap);
    header.appendChild(meterWrap);
    root.appendChild(header);

    // Hint Banner
    const hint = document.createElement('div');
    hint.textContent = `Guidance: ${this.boss.persuasionHint}`;
    hint.style.fontSize = '12px';
    hint.style.color = '#fde68a';
    hint.style.background = 'rgba(250, 204, 21, 0.08)';
    hint.style.border = '1px solid rgba(250, 204, 21, 0.25)';
    hint.style.borderRadius = '6px';
    hint.style.padding = '6px 10px';
    hint.style.marginBottom = '10px';
    root.appendChild(hint);

    // Chat Log
    const log = document.createElement('div');
    log.style.flex = '1';
    log.style.overflowY = 'auto';
    log.style.display = 'flex';
    log.style.flexDirection = 'column';
    log.style.gap = '8px';
    log.style.paddingRight = '4px';
    log.style.marginBottom = '10px';

    for (const entry of this.history) {
      const bubble = document.createElement('div');
      bubble.style.maxWidth = '86%';
      bubble.style.padding = '8px 12px';
      bubble.style.borderRadius = '8px';
      bubble.style.fontSize = '13px';
      bubble.style.lineHeight = '1.4';
      bubble.style.alignSelf = entry.role === 'player' ? 'flex-end' : 'flex-start';

      if (entry.role === 'player') {
        bubble.style.background = 'rgba(14, 165, 233, 0.22)';
        bubble.style.border = '1px solid rgba(56, 189, 248, 0.45)';
        bubble.textContent = `Thunder Monkey: ${entry.text}`;
      } else {
        bubble.style.background = 'rgba(30, 41, 59, 0.9)';
        bubble.style.border = '1px solid rgba(148, 163, 184, 0.35)';
        bubble.textContent = `${this.boss.name}: ${entry.text}`;
      }
      log.appendChild(bubble);
    }
    root.appendChild(log);
    log.scrollTop = log.scrollHeight;

    // Outcome panels or input bar
    if (this.resolved === 'convinced') {
      root.appendChild(this.buildVictoryPanel());
      return;
    }

    if (this.resolved === 'failed') {
      root.appendChild(this.buildFailurePanel());
      return;
    }

    // Quick-argument chips
    const chipsRow = document.createElement('div');
    chipsRow.style.display = 'flex';
    chipsRow.style.flexWrap = 'wrap';
    chipsRow.style.gap = '6px';
    chipsRow.style.marginBottom = '8px';

    for (const promptText of this.boss.quickPrompts) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = promptText;
      chip.disabled = this.busy;
      chip.style.fontSize = '11px';
      chip.style.padding = '5px 8px';
      chip.style.borderRadius = '6px';
      chip.style.border = '1px solid rgba(56, 189, 248, 0.35)';
      chip.style.background = 'rgba(15, 23, 42, 0.9)';
      chip.style.color = '#bae6fd';
      chip.style.cursor = this.busy ? 'wait' : 'pointer';
      chip.style.textAlign = 'left';
      chip.onclick = () => void this.submitMessage(promptText);
      chipsRow.appendChild(chip);
    }
    root.appendChild(chipsRow);

    // Input row
    const form = document.createElement('form');
    form.style.display = 'flex';
    form.style.gap = '8px';

    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.placeholder = this.busy
      ? `${this.boss.name} is considering your words...`
      : 'Speak to the commander (or click an argument above)...';
    textInput.disabled = this.busy;
    textInput.style.flex = '1';
    textInput.style.padding = '9px 12px';
    textInput.style.borderRadius = '8px';
    textInput.style.border = '1px solid rgba(148, 163, 184, 0.4)';
    textInput.style.background = '#0f172a';
    textInput.style.color = '#ffffff';
    textInput.style.fontSize = '13px';
    textInput.style.outline = 'none';

    const sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.textContent = this.busy ? '...' : 'Persuade';
    sendBtn.disabled = this.busy;
    sendBtn.style.padding = '9px 18px';
    sendBtn.style.borderRadius = '8px';
    sendBtn.style.border = 'none';
    sendBtn.style.background = '#0284c7';
    sendBtn.style.color = '#ffffff';
    sendBtn.style.fontWeight = '700';
    sendBtn.style.cursor = this.busy ? 'wait' : 'pointer';

    form.onsubmit = (e) => {
      e.preventDefault();
      const val = textInput.value.trim();
      if (val) void this.submitMessage(val);
    };

    form.appendChild(textInput);
    form.appendChild(sendBtn);
    root.appendChild(form);

    if (!this.busy) {
      setTimeout(() => textInput.focus(), 20);
    }
  }

  private buildVictoryPanel(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.background = 'rgba(20, 83, 45, 0.38)';
    panel.style.border = '1px solid rgba(74, 222, 128, 0.55)';
    panel.style.borderRadius = '10px';
    panel.style.padding = '12px 14px';
    panel.style.display = 'flex';
    panel.style.justifyContent = 'space-between';
    panel.style.alignItems = 'center';
    panel.style.gap = '12px';

    const textWrap = document.createElement('div');
    const heading = document.createElement('div');
    heading.textContent = `SKY-SEAL YIELDED: ${this.boss.sealName}`;
    heading.style.fontSize = '14px';
    heading.style.fontWeight = '800';
    heading.style.color = '#86efac';

    const reward = document.createElement('div');
    reward.textContent = `Seal Blessing Absorbed: ${this.boss.reward.label}`;
    reward.style.fontSize = '13px';
    reward.style.color = '#fef08a';
    reward.style.marginTop = '3px';

    textWrap.appendChild(heading);
    textWrap.appendChild(reward);

    const btn = document.createElement('button');
    btn.type = 'button';
    const next = nextLevel(this.levelId);
    btn.textContent = next ? `Advance to ${next.name} →` : 'Claim True Ending →';
    btn.style.padding = '10px 18px';
    btn.style.borderRadius = '8px';
    btn.style.border = 'none';
    btn.style.background = '#16a34a';
    btn.style.color = '#ffffff';
    btn.style.fontWeight = '700';
    btn.style.cursor = 'pointer';
    btn.onclick = () => this.finishVictory();

    panel.appendChild(textWrap);
    panel.appendChild(btn);
    return panel;
  }

  private buildFailurePanel(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.background = 'rgba(127, 29, 29, 0.42)';
    panel.style.border = '1px solid rgba(248, 113, 113, 0.55)';
    panel.style.borderRadius = '10px';
    panel.style.padding = '12px 14px';
    panel.style.display = 'flex';
    panel.style.justifyContent = 'space-between';
    panel.style.alignItems = 'center';
    panel.style.gap = '12px';

    const msg = document.createElement('div');
    msg.textContent = `${this.boss.name} refuses to yield the Sky-Seal after ${MAX_TURNS} turns!`;
    msg.style.fontSize = '13px';
    msg.style.color = '#fecaca';

    const btnRow = document.createElement('div');
    btnRow.style.display = 'flex';
    btnRow.style.gap = '8px';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.textContent = 'Retry Dialogue';
    retryBtn.style.padding = '8px 14px';
    retryBtn.style.borderRadius = '8px';
    retryBtn.style.border = '1px solid #38bdf8';
    retryBtn.style.background = '#0f172a';
    retryBtn.style.color = '#7dd3fc';
    retryBtn.style.cursor = 'pointer';
    retryBtn.onclick = () => {
      this.score = 20;
      this.turn = 0;
      this.resolved = 'pending';
      this.history = [{ role: 'boss', text: this.boss.openingLine }];
      this.renderOverlay();
    };

    const rematchBtn = document.createElement('button');
    rematchBtn.type = 'button';
    rematchBtn.textContent = 'Rematch Boss';
    rematchBtn.style.padding = '8px 14px';
    rematchBtn.style.borderRadius = '8px';
    rematchBtn.style.border = 'none';
    rematchBtn.style.background = '#dc2626';
    rematchBtn.style.color = '#ffffff';
    rematchBtn.style.fontWeight = '700';
    rematchBtn.style.cursor = 'pointer';
    rematchBtn.onclick = () => {
      input.setLocked(false);
      this.cleanupOverlay();
      this.scene.start(SCENES.GAME, { levelId: this.levelId });
    };

    btnRow.appendChild(retryBtn);
    btnRow.appendChild(rematchBtn);
    panel.appendChild(msg);
    panel.appendChild(btnRow);
    return panel;
  }

  private async submitMessage(message: string): Promise<void> {
    if (this.busy || this.resolved !== 'pending') return;

    this.busy = true;
    this.turn += 1;
    this.history.push({ role: 'player', text: message });
    this.renderOverlay();

    const result = await sendPersuasionTurn({
      boss: this.boss,
      history: this.history.slice(0, -1),
      playerMessage: message,
      currentScore: this.score,
      turnNumber: this.turn,
      maxTurns: MAX_TURNS,
      sealsYielded: [...gameState.sealsYielded],
    });

    if (!this.scene.isActive(SCENES.PERSUASION)) return;

    this.busy = false;
    this.score = result.persuasion_score;
    this.sourceLabel =
      result.source === 'llm' ? 'AI Mode: Live LLM' : 'AI Mode: Offline Chronicle Fallback';
    this.history.push({ role: 'boss', text: result.boss_reply });

    if (result.convinced) {
      this.resolved = 'convinced';
      sfx.sealShatter();
      gameState.grantSeal(this.boss.id, this.boss.reward);
      gameState.addScore(500);
      save.recordBest(this.levelId, {
        coins: gameState.levelCoins,
        score: gameState.score,
      });
      const next = nextLevel(this.levelId);
      if (next) save.unlock(next.id);
    } else if (this.turn >= MAX_TURNS) {
      this.resolved = 'failed';
      sfx.hurt();
    }

    this.renderOverlay();
  }

  private finishVictory(): void {
    input.setLocked(false);
    this.cleanupOverlay();

    const result: RunResult = {
      outcome: 'complete',
      levelId: this.levelId,
      coins: gameState.coins,
      score: gameState.score,
      lives: gameState.lives,
      sealYielded: this.boss.sealName,
      rewardLabel: this.boss.reward.label,
      trueEnding: Boolean(this.boss.reward.isTrueEnding),
    };

    this.scene.start(SCENES.RESULT, result);
  }
}
