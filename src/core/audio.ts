/**
 * Lightweight Web Audio synthesizer for crisp combat & storm sound effects.
 * Zero external audio assets required; fails silently in headless/Node environments.
 */
class AudioSynth {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  jump(): void {
    this.tone(240, 520, 0.11, 'triangle', 0.08);
  }

  pickup(): void {
    this.tone(580, 960, 0.08, 'sine', 0.08);
    this.tone(880, 1320, 0.1, 'triangle', 0.06, 0.04);
  }

  hammer(): void {
    this.tone(190, 75, 0.14, 'sawtooth', 0.12);
    this.tone(420, 180, 0.09, 'square', 0.06);
  }

  thunder(): void {
    this.tone(720, 95, 0.24, 'sawtooth', 0.14);
    this.tone(140, 48, 0.3, 'square', 0.12, 0.03);
  }

  ultimate(): void {
    this.tone(520, 55, 0.45, 'sawtooth', 0.16);
    this.tone(880, 220, 0.35, 'triangle', 0.12, 0.04);
    this.tone(110, 40, 0.5, 'square', 0.12, 0.08);
  }

  enemyDown(): void {
    this.tone(360, 140, 0.14, 'triangle', 0.1);
  }

  hurt(): void {
    this.tone(170, 70, 0.18, 'sawtooth', 0.12);
  }

  sealShatter(): void {
    this.tone(330, 660, 0.22, 'triangle', 0.11);
    this.tone(440, 880, 0.24, 'sine', 0.1, 0.1);
    this.tone(660, 1320, 0.35, 'triangle', 0.12, 0.2);
  }
}

export const sfx = new AudioSynth();
