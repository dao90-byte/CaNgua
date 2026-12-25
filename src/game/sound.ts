// Synthesized tactile tabletop audio using Web Audio API (no external files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDiceTap(face: number) {
    const base = 260 + face * 36;
    const jitter = 1 + (Math.random() - 0.5) * 0.08;
    this.playTone(base * jitter, 0.08, 'triangle', 0.16, 0, base * 0.72);
  }

  playPawnMove() {
    this.playTone(340, 0.07, 'sine', 0.13, 0, 520);
    this.playTone(460, 0.09, 'triangle', 0.11, 0.07, 640);
  }

  playCoinGain() {
    this.playTone(660, 0.11, 'sine', 0.14, 0);
    this.playTone(990, 0.18, 'triangle', 0.14, 0.08);
  }

  playPenalty() {
    this.playTone(230, 0.16, 'sawtooth', 0.1, 0, 140);
    this.playTone(165, 0.24, 'sawtooth', 0.1, 0.12, 95);
  }

  playTwistFanfare() {
    this.playTone(440, 0.12, 'triangle', 0.14, 0);
    this.playTone(554, 0.12, 'triangle', 0.14, 0.09);
    this.playTone(659, 0.16, 'triangle', 0.15, 0.18);
    this.playTone(880, 0.28, 'sine', 0.16, 0.27);
  }

  playBoom() {
    this.playTone(140, 0.28, 'sawtooth', 0.18, 0, 42);
    this.playTone(95, 0.34, 'square', 0.12, 0.04, 38);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, i === 3 ? 0.45 : 0.16, 'triangle', 0.16, i * 0.11);
    });
  }
}

export const sound = new SoundEngine();
