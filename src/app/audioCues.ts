import { rankVoices } from './voices';

/**
 * Sound and speech cues: a two-tone chirp plus a spoken guard reminder, and a bell plus the
 * punch numbers ("one, two, three") for coach callouts.
 *
 * The coach speaks the interface language with the most human male voice the device has (see
 * voices.ts), slightly lower pitched, varying its phrases like a real coach. Without a voice
 * for the language it stays silent rather than mispronounce: Azerbaijani read by an English
 * voice is gibberish. Tones still play, and the screen carries the message.
 */
export interface VoiceConfig {
  /** BCP 47 tag, e.g. "az-AZ". */
  lang: string;
  /** Guard reminders; one is picked at random each time so it doesn't sound canned. */
  handsUp: readonly string[];
  /** Spoken names of punch numbers 1–6. */
  numbers: readonly string[];
}

const DEFAULT_VOICE: VoiceConfig = {
  lang: 'en-US',
  handsUp: ['Hands up!'],
  numbers: ['one', 'two', 'three', 'four', 'five', 'six'],
};

/** A touch lower than the default reads as calmer and more like a coach. */
const COACH_PITCH = 0.9;

export class AudioCues {
  private ctx: AudioContext | null = null;
  private lastCueAt = -Infinity;
  private lastPhrase = -1;
  private voice: VoiceConfig = DEFAULT_VOICE;
  /** Voice the athlete chose in settings; empty = automatic. */
  private preferredName = '';
  private synthVoice: SpeechSynthesisVoice | null = null;

  constructor(private readonly minIntervalMs = 2500) {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Voice lists load asynchronously in most browsers.
      window.speechSynthesis.addEventListener('voiceschanged', this.pickVoice);
    }
  }

  setVoice(voice: VoiceConfig, preferredName = ''): void {
    this.voice = voice;
    this.preferredName = preferredName;
    this.pickVoice();
  }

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
    this.tones([880, 1320], 0.09);
    this.say(this.nextPhrase(), 1.1);
  }

  /** Calls a combination by its punch numbers, the way a coach does: short, with beats. */
  callCombo(combo: readonly number[]): void {
    this.tones([660], 0.22);
    const words = combo.map((n) => this.voice.numbers[n - 1] ?? String(n));
    this.say(words.join(', '), 1.15);
  }

  /**
   * Boxing bell: one strike opens a round, three close it. Synthesised from the inharmonic
   * partials of a struck bell, so no audio file is shipped.
   */
  bell(strikes = 1): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const PARTIALS: readonly [number, number][] = [
      [1, 0.5],
      [2.32, 0.28],
      [4.25, 0.14],
      [6.8, 0.06],
    ];
    const base = 820;
    for (let s = 0; s < strikes; s++) {
      const t0 = ctx.currentTime + s * 0.32;
      for (const [ratio, level] of PARTIALS) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = base * ratio;
        const decay = 1.6 / ratio;
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.22 * level, t0 + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0005, t0 + decay);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + decay);
      }
    }
  }

  /** The clapper: ten seconds left in the round or the rest. */
  clapper(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (let i = 0; i < 2; i++) {
      const t0 = ctx.currentTime + i * 0.16;
      const length = Math.floor(ctx.sampleRate * 0.04);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < length; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / length) ** 3;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1900;
      band.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.value = 0.9;
      src.connect(band).connect(gain).connect(ctx.destination);
      src.start(t0);
    }
  }

  /** Plays a sample so the athlete can judge the voice from the settings. */
  preview(text: string): void {
    this.unlock();
    this.say(text, 1.05);
  }

  private nextPhrase(): string {
    const list = this.voice.handsUp;
    if (list.length <= 1) return list[0] ?? '';
    let i = Math.floor(Math.random() * list.length);
    if (i === this.lastPhrase) i = (i + 1) % list.length;
    this.lastPhrase = i;
    return list[i] ?? '';
  }

  private readonly pickVoice = (): void => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const ranked = rankVoices(window.speechSynthesis.getVoices(), this.voice.lang);
    this.synthVoice = ranked.find((v) => v.name === this.preferredName) ?? ranked[0] ?? null;
  };

  private say(text: string, rate: number): void {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voice = this.synthVoice;
    // English is safe to hand to the default voice; other languages need a real match.
    if (!voice && !this.voice.lang.startsWith('en')) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = this.voice.lang;
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = COACH_PITCH;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  private tones(freqs: readonly number[], length: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const start = ctx.currentTime;
    for (const [i, freq] of freqs.entries()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = start + i * length;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.18, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + length * 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + length);
    }
  }

  dispose(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.removeEventListener('voiceschanged', this.pickVoice);
    }
    void this.ctx?.close();
    this.ctx = null;
  }
}
