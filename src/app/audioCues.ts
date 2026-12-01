/**
 * Spoken + tonal cue for a dropped guard. A short two-tone chirp cuts through gym noise
 * faster than speech; the spoken "Hands up" says what it means.
 */
export class AudioCues {
  private ctx: AudioContext | null = null;
  private lastCueAt = -Infinity;

  constructor(private readonly minIntervalMs = 2500) {}

  /** Must be called from a user gesture (browsers block audio until then). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      this.ctx = null;
    }
  }

  handsUp(): void {
    const now = performance.now();
    if (now - this.lastCueAt < this.minIntervalMs) return;
    this.lastCueAt = now;
    this.chirp();
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance('Hands up');
      u.rate = 1.15;
      u.lang = 'en-US';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  }

  private chirp(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const start = ctx.currentTime;
    for (const [i, freq] of [880, 1320].entries()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = start + i * 0.09;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    }
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
  }
}
