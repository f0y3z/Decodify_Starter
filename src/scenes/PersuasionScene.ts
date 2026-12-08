import Phaser from 'phaser';
import { aiConfig } from '@/ai/client';
import { SCENES } from '@/config/game';
import { getLevelMeta } from '@/config/levels';
import { sfx } from '@/core/audio';
import { nextLevel } from '@/levels/worlds';
import { sendPersuasionTurn } from '@/services/llmService';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { save } from '@/systems/SaveManager';
import type { BossConfig, BossId, PersuasionTurn, RunResult } from '@/types';

interface PersuasionSceneData {
  levelId: string;
  boss?: BossConfig;
}

const MAX_TURNS = 5;

const RANK_CRESTS: Record<BossId, string> = {
  stormguard: '🛡',
  thunderlord: '⚡',
  stormlord: '🪓',
  thundergod: '👑',
};

/**
 * Post-Boss LLM Persuasion Gate (v2).
 * Renders character-side speech bubbles directly above Thunder Monkey (left)
 * and the kneeling Boss (right), with a slim top persuasion meter and a
 * minimal bottom Speak strip.
 */
export class PersuasionScene extends Phaser.Scene {
  private levelId = '1-1';
  private boss!: BossConfig;
  private history: PersuasionTurn[] = [];
  private score = 20;
  private turn = 0;
  private busy = false;
  private showHistory = false;
  private resolved: 'pending' | 'convinced' | 'failed' = 'pending';
  private sourceLabel = 'Offline Fallback';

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
    this.showHistory = false;
    this.resolved = 'pending';

    const cfg = aiConfig();
    this.sourceLabel =
      cfg.provider === 'gemini'
        ? `Gemini (${cfg.geminiModel})`
        : cfg.provider === 'openai-compatible'
          ? 'Live LLM Gateway'
          : 'Offline Chronicle';

    this.history = [{ role: 'boss', text: this.boss.openingLine }];

    input.setLocked(true);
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
    root.style.pointerEvents = 'none';
    root.style.boxSizing = 'border-box';
    root.style.color = '#f1f5f9';
    root.style.fontFamily = 'system-ui, -apple-system, Segoe UI, sans-serif';
    root.style.overflow = 'hidden';

    document.body.appendChild(root);
    this.overlayRoot = root;

    const syncBounds = () => {
      if (!this.overlayRoot) return;
      const rect = this.game.canvas.getBoundingClientRect();
      this.overlayRoot.style.left = `${rect.left}px`;
      this.overlayRoot.style.top = `${rect.top}px`;
      this.overlayRoot.style.width = `${rect.width}px`;
      this.overlayRoot.style.height = `${rect.height}px`;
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

  private latestLine(role: 'player' | 'boss'): string | null {
    for (let i = this.history.length - 1; i >= 0; i--) {
      if (this.history[i].role === role) return this.history[i].text;
    }
    return null;
  }

  private renderOverlay(): void {
    const root = this.overlayRoot;
    if (!root) return;

    root.innerHTML = '';
    const threshold = this.boss.persuasionThreshold;
    const turnsLeft = Math.max(0, MAX_TURNS - this.turn);
    const crest = RANK_CRESTS[this.boss.id] ?? '⚡';

    // 1. Slim Floating Top Meter Pill
    const topHud = document.createElement('div');
    topHud.id = 'persuasion-hud';
    topHud.style.position = 'absolute';
    topHud.style.top = '10px';
    topHud.style.left = '2.5%';
    topHud.style.right = '2.5%';
    topHud.style.pointerEvents = 'auto';
    topHud.style.display = 'flex';
    topHud.style.justifyContent = 'space-between';
    topHud.style.alignItems = 'center';
    topHud.style.gap = '12px';
    topHud.style.padding = '6px 14px';
    topHud.style.borderRadius = '999px';
    topHud.style.background = 'rgba(9, 15, 29, 0.82)';
    topHud.style.backdropFilter = 'blur(8px)';
    topHud.style.border = '1px solid rgba(251, 191, 36, 0.45)';
    topHud.style.boxShadow = '0 6px 20px rgba(0, 0, 0, 0.45)';

    const hudLeft = document.createElement('div');
    hudLeft.style.display = 'flex';
    hudLeft.style.alignItems = 'center';
    hudLeft.style.gap = '8px';
    hudLeft.style.minWidth = '0';

    const titleSpan = document.createElement('span');
    titleSpan.textContent = `${crest} ${this.boss.name.toUpperCase()} • ${this.boss.persuasionTheme}`;
    titleSpan.style.fontSize = '12px';
    titleSpan.style.fontWeight = '800';
    titleSpan.style.color = '#fde68a';
    titleSpan.style.whiteSpace = 'nowrap';

    const hintSpan = document.createElement('span');
    hintSpan.textContent = this.boss.persuasionHint;
    hintSpan.style.fontSize = '11px';
    hintSpan.style.color = '#cbd5e1';
    hintSpan.style.whiteSpace = 'nowrap';
    hintSpan.style.overflow = 'hidden';
    hintSpan.style.textOverflow = 'ellipsis';

    hudLeft.appendChild(titleSpan);
    hudLeft.appendChild(hintSpan);

    const hudRight = document.createElement('div');
    hudRight.style.display = 'flex';
    hudRight.style.alignItems = 'center';
    hudRight.style.gap = '10px';
    hudRight.style.flexShrink = '0';

    const meterText = document.createElement('span');
    meterText.textContent = `${this.score}% / ${threshold}%  •  ${turnsLeft} left`;
    meterText.style.fontSize = '11px';
    meterText.style.fontFamily = 'ui-monospace, monospace';
    meterText.style.fontWeight = '700';
    meterText.style.color = this.score >= threshold ? '#86efac' : '#fde68a';

    const barOuter = document.createElement('div');
    barOuter.style.width = '92px';
    barOuter.style.height = '7px';
    barOuter.style.borderRadius = '999px';
    barOuter.style.background = 'rgba(30, 41, 59, 0.9)';
    barOuter.style.border = '1px solid rgba(148, 163, 184, 0.3)';
    barOuter.style.overflow = 'hidden';

    const barInner = document.createElement('div');
    barInner.style.height = '100%';
    barInner.style.width = `${Math.min(100, Math.max(0, this.score))}%`;
    barInner.style.background =
      this.score >= threshold
        ? 'linear-gradient(90deg, #22c55e 0%, #86efac 100%)'
        : 'linear-gradient(90deg, #38bdf8 0%, #fbbf24 100%)';
    barInner.style.transition = 'width 240ms ease';
    barOuter.appendChild(barInner);

    const modePill = document.createElement('span');
    modePill.textContent = this.sourceLabel;
    modePill.style.fontSize = '10px';
    modePill.style.color = '#94a3b8';

    const logBtn = document.createElement('button');
    logBtn.type = 'button';
    logBtn.textContent = this.showHistory ? 'Hide Log' : `Log (${this.history.length})`;
    logBtn.style.fontSize = '10.5px';
    logBtn.style.padding = '2px 8px';
    logBtn.style.borderRadius = '999px';
    logBtn.style.border = '1px solid rgba(56, 189, 248, 0.45)';
    logBtn.style.background = 'rgba(15, 23, 42, 0.85)';
    logBtn.style.color = '#7dd3fc';
    logBtn.style.cursor = 'pointer';
    logBtn.onclick = () => {
      this.showHistory = !this.showHistory;
      this.renderOverlay();
    };

    hudRight.appendChild(meterText);
    hudRight.appendChild(barOuter);
    hudRight.appendChild(modePill);
    hudRight.appendChild(logBtn);

    topHud.appendChild(hudLeft);
    topHud.appendChild(hudRight);
    root.appendChild(topHud);

    // 2. Character-Side Speech Bubbles in the Arena
    const playerText = this.latestLine('player');
    const playerBubble = this.createSpeechBubble({
      id: 'persuasion-bubble-player',
      side: 'left',
      speaker: '⚡ THUNDER MONKEY',
      text:
        playerText ??
        `Speak below to challenge ${this.boss.name} on ${this.boss.persuasionTheme.toLowerCase()}.`,
      muted: !playerText,
      accentBorder: 'rgba(56, 189, 248, 0.85)',
      bg: 'rgba(8, 22, 42, 0.88)',
      tagBg: '#0284c7',
      tagColor: '#f8fafc',
      tailLeftPercent: 64,
      bottomPercent: 50,
    });
    root.appendChild(playerBubble);

    const bossText = this.busy
      ? `${this.boss.name} is weighing your argument...`
      : (this.latestLine('boss') ?? this.boss.openingLine);
    const bossBubble = this.createSpeechBubble({
      id: 'persuasion-bubble-boss',
      side: 'right',
      speaker: `${crest} ${this.boss.name.toUpperCase()}`,
      text: bossText,
      muted: this.busy,
      accentBorder: 'rgba(251, 191, 36, 0.85)',
      bg: 'rgba(20, 16, 12, 0.88)',
      tagBg: '#b45309',
      tagColor: '#fef3c7',
      tailLeftPercent: 34,
      bottomPercent: 53,
    });
    root.appendChild(bossBubble);

    // Optional expandable transcript drawer
    if (this.showHistory) {
      root.appendChild(this.buildHistoryDrawer());
    }

    // 3. Minimal Bottom Input Strip (or Victory / Failure bar)
    const dock = document.createElement('div');
    dock.id = 'persuasion-dock';
    dock.style.position = 'absolute';
    dock.style.bottom = '10px';
    dock.style.left = '3%';
    dock.style.right = '3%';
    dock.style.pointerEvents = 'auto';
    dock.style.display = 'flex';
    dock.style.flexDirection = 'column';
    dock.style.gap = '6px';
    dock.style.padding = '8px 12px';
    dock.style.borderRadius = '14px';
    dock.style.background = 'rgba(9, 14, 26, 0.82)';
    dock.style.backdropFilter = 'blur(8px)';
    dock.style.border = '1px solid rgba(148, 163, 184, 0.35)';
    dock.style.boxShadow = '0 10px 28px rgba(0, 0, 0, 0.5)';

    if (this.resolved === 'convinced') {
      dock.appendChild(this.buildVictoryPanel());
      root.appendChild(dock);
      return;
    }

    if (this.resolved === 'failed') {
      dock.appendChild(this.buildFailurePanel());
      root.appendChild(dock);
      return;
    }

    // Quick argument chips row
    const chipsRow = document.createElement('div');
    chipsRow.style.display = 'flex';
    chipsRow.style.gap = '6px';
    chipsRow.style.overflowX = 'auto';

    for (const promptText of this.boss.quickPrompts) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = promptText;
      chip.disabled = this.busy;
      chip.style.fontSize = '11px';
      chip.style.padding = '3px 9px';
      chip.style.borderRadius = '999px';
      chip.style.border = '1px solid rgba(56, 189, 248, 0.4)';
      chip.style.background = 'rgba(15, 23, 42, 0.9)';
      chip.style.color = '#bae6fd';
      chip.style.cursor = this.busy ? 'wait' : 'pointer';
      chip.style.whiteSpace = 'nowrap';
      chip.style.flexShrink = '0';
      chip.onclick = () => void this.submitMessage(promptText);
      chipsRow.appendChild(chip);
    }
    dock.appendChild(chipsRow);

    // Input row
    const form = document.createElement('form');
    form.style.display = 'flex';
    form.style.gap = '8px';

    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.placeholder = this.busy
      ? `${this.boss.name} is considering your words...`
      : `Speak to ${this.boss.name} (or click a prompt above)...`;
    textInput.disabled = this.busy;
    textInput.style.flex = '1';
    textInput.style.padding = '7px 12px';
    textInput.style.borderRadius = '999px';
    textInput.style.border = '1px solid rgba(56, 189, 248, 0.45)';
    textInput.style.background = 'rgba(15, 23, 42, 0.95)';
    textInput.style.color = '#ffffff';
    textInput.style.fontSize = '12.5px';
    textInput.style.outline = 'none';
    textInput.addEventListener('keydown', (e) => e.stopPropagation());
    textInput.addEventListener('keyup', (e) => e.stopPropagation());

    const sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.textContent = this.busy ? '...' : 'Speak';
    sendBtn.disabled = this.busy;
    sendBtn.style.padding = '7px 18px';
    sendBtn.style.borderRadius = '999px';
    sendBtn.style.border = '1px solid rgba(254, 240, 138, 0.55)';
    sendBtn.style.background = 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)';
    sendBtn.style.color = '#ffffff';
    sendBtn.style.fontSize = '12.5px';
    sendBtn.style.fontWeight = '700';
    sendBtn.style.cursor = this.busy ? 'wait' : 'pointer';

    form.onsubmit = (e) => {
      e.preventDefault();
      const val = textInput.value.trim();
      if (val) void this.submitMessage(val);
    };

    form.appendChild(textInput);
    form.appendChild(sendBtn);
    dock.appendChild(form);
    root.appendChild(dock);

    if (!this.busy && !this.showHistory) {
      setTimeout(() => textInput.focus(), 20);
    }
  }

  private createSpeechBubble(opts: {
    id: string;
    side: 'left' | 'right';
    speaker: string;
    text: string;
    muted: boolean;
    accentBorder: string;
    bg: string;
    tagBg: string;
    tagColor: string;
    tailLeftPercent: number;
    bottomPercent: number;
  }): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.id = opts.id;
    wrap.style.position = 'absolute';
    wrap.style[opts.side] = '3%';
    wrap.style.bottom = `${opts.bottomPercent}%`;
    wrap.style.width = '42%';
    wrap.style.maxHeight = '34%';
    wrap.style.pointerEvents = 'auto';
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';

    const bubble = document.createElement('div');
    bubble.style.position = 'relative';
    bubble.style.padding = '12px 15px 11px';
    bubble.style.borderRadius = '24px';
    bubble.style.background = opts.bg;
    bubble.style.backdropFilter = 'blur(8px)';
    bubble.style.border = `2px solid ${opts.accentBorder}`;
    bubble.style.boxShadow = '0 10px 26px rgba(0, 0, 0, 0.48)';
    bubble.style.overflowY = 'auto';

    const tag = document.createElement('div');
    tag.textContent = opts.speaker;
    tag.style.display = 'inline-block';
    tag.style.fontSize = '10px';
    tag.style.fontWeight = '800';
    tag.style.letterSpacing = '0.04em';
    tag.style.padding = '2px 8px';
    tag.style.borderRadius = '999px';
    tag.style.background = opts.tagBg;
    tag.style.color = opts.tagColor;
    tag.style.marginBottom = '5px';

    const body = document.createElement('div');
    body.textContent = opts.text;
    body.style.fontSize = '12.5px';
    body.style.lineHeight = '1.38';
    body.style.color = opts.muted ? '#94a3b8' : '#f8fafc';
    body.style.fontStyle = opts.muted ? 'italic' : 'normal';

    bubble.appendChild(tag);
    bubble.appendChild(body);
    wrap.appendChild(bubble);

    // Speech-bubble pointer tail pointing down toward the speaking character
    const tailOuter = document.createElement('div');
    tailOuter.style.position = 'relative';
    tailOuter.style.left = `${opts.tailLeftPercent}%`;
    tailOuter.style.width = '0';
    tailOuter.style.height = '0';
    tailOuter.style.marginTop = '-1px';
    tailOuter.style.borderLeft = '9px solid transparent';
    tailOuter.style.borderRight = '9px solid transparent';
    tailOuter.style.borderTop = `11px solid ${opts.accentBorder}`;

    const tailInner = document.createElement('div');
    tailInner.style.position = 'absolute';
    tailInner.style.left = '-7px';
    tailInner.style.top = '-12px';
    tailInner.style.width = '0';
    tailInner.style.height = '0';
    tailInner.style.borderLeft = '7px solid transparent';
    tailInner.style.borderRight = '7px solid transparent';
    tailInner.style.borderTop = `9px solid ${opts.bg}`;

    tailOuter.appendChild(tailInner);
    wrap.appendChild(tailOuter);

    return wrap;
  }

  private buildHistoryDrawer(): HTMLDivElement {
    const drawer = document.createElement('div');
    drawer.style.position = 'absolute';
    drawer.style.top = '52px';
    drawer.style.left = '18%';
    drawer.style.right = '18%';
    drawer.style.bottom = '24%';
    drawer.style.pointerEvents = 'auto';
    drawer.style.display = 'flex';
    drawer.style.flexDirection = 'column';
    drawer.style.gap = '6px';
    drawer.style.padding = '12px 14px';
    drawer.style.borderRadius = '14px';
    drawer.style.background = 'rgba(7, 12, 24, 0.94)';
    drawer.style.border = '1px solid rgba(56, 189, 248, 0.45)';
    drawer.style.boxShadow = '0 16px 40px rgba(0, 0, 0, 0.72)';
    drawer.style.overflowY = 'auto';
    drawer.style.zIndex = '5';

    for (const entry of this.history) {
      const line = document.createElement('div');
      line.style.padding = '6px 10px';
      line.style.borderRadius = '10px';
      line.style.fontSize = '12px';
      line.style.lineHeight = '1.35';
      line.style.alignSelf = entry.role === 'player' ? 'flex-start' : 'flex-end';
      line.style.maxWidth = '86%';
      if (entry.role === 'player') {
        line.style.background = 'rgba(14, 165, 233, 0.2)';
        line.style.border = '1px solid rgba(56, 189, 248, 0.45)';
        line.textContent = `Thunder Monkey: ${entry.text}`;
      } else {
        line.style.background = 'rgba(180, 83, 9, 0.22)';
        line.style.border = '1px solid rgba(251, 191, 36, 0.45)';
        line.textContent = `${this.boss.name}: ${entry.text}`;
      }
      drawer.appendChild(line);
    }

    return drawer;
  }

  private buildVictoryPanel(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.display = 'flex';
    panel.style.justifyContent = 'space-between';
    panel.style.alignItems = 'center';
    panel.style.gap = '10px';

    const textWrap = document.createElement('div');
    const heading = document.createElement('div');
    heading.textContent = `SKY-SEAL YIELDED: ${this.boss.sealName}`;
    heading.style.fontSize = '12.5px';
    heading.style.fontWeight = '800';
    heading.style.color = '#86efac';

    const reward = document.createElement('div');
    reward.textContent = `Seal Blessing Absorbed: ${this.boss.reward.label}`;
    reward.style.fontSize = '12px';
    reward.style.color = '#fef08a';
    reward.style.marginTop = '2px';

    textWrap.appendChild(heading);
    textWrap.appendChild(reward);

    const btn = document.createElement('button');
    btn.type = 'button';
    const next = nextLevel(this.levelId);
    btn.textContent = next ? `Advance to ${next.name} →` : 'Claim True Ending →';
    btn.style.padding = '8px 16px';
    btn.style.borderRadius = '999px';
    btn.style.border = 'none';
    btn.style.background = '#16a34a';
    btn.style.color = '#ffffff';
    btn.style.fontSize = '12.5px';
    btn.style.fontWeight = '700';
    btn.style.cursor = 'pointer';
    btn.style.whiteSpace = 'nowrap';
    btn.onclick = () => this.finishVictory();

    panel.appendChild(textWrap);
    panel.appendChild(btn);
    return panel;
  }

  private buildFailurePanel(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.style.display = 'flex';
    panel.style.justifyContent = 'space-between';
    panel.style.alignItems = 'center';
    panel.style.gap = '10px';

    const msg = document.createElement('div');
    msg.textContent = `${this.boss.name} refuses to yield the Sky-Seal after ${MAX_TURNS} turns!`;
    msg.style.fontSize = '12px';
    msg.style.color = '#fecaca';

    const btnRow = document.createElement('div');
    btnRow.style.display = 'flex';
    btnRow.style.gap = '8px';
    btnRow.style.flexShrink = '0';

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.textContent = 'Retry Dialogue';
    retryBtn.style.padding = '6px 14px';
    retryBtn.style.borderRadius = '999px';
    retryBtn.style.border = '1px solid #38bdf8';
    retryBtn.style.background = '#0f172a';
    retryBtn.style.color = '#7dd3fc';
    retryBtn.style.fontSize = '12px';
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
    rematchBtn.style.padding = '6px 14px';
    rematchBtn.style.borderRadius = '999px';
    rematchBtn.style.border = 'none';
    rematchBtn.style.background = '#dc2626';
    rematchBtn.style.color = '#ffffff';
    rematchBtn.style.fontSize = '12px';
    rematchBtn.style.fontWeight = '700';
    rematchBtn.style.cursor = 'pointer';
    rematchBtn.onclick = () => {
      input.setLocked(false);
      this.cleanupOverlay();
      this.scene.stop(SCENES.GAME);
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
    const cfg = aiConfig();
    this.sourceLabel =
      result.source === 'llm'
        ? cfg.provider === 'gemini'
          ? `Gemini Live (${cfg.geminiModel})`
          : 'Live LLM Gateway'
        : 'Offline Fallback';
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

    this.scene.stop(SCENES.GAME);
    this.scene.start(SCENES.RESULT, result);
  }
}
