import { clipIds } from './voiceClipIds';
import { VoiceClips } from './voiceClips';
import { rankVoices } from './voices';

/**
 * Sound and speech cues: a two-tone chirp plus a spoken guard reminder, a bell plus the
 * punch numbers ("one, two, three") for coach callouts, and the round announcements.
 *
 * By default the coach speaks with BoxVision's own recorded neural voice (voiceClips.ts): the
 * same human voice on every device. Athletes can pick a device voice instead; that is also
 * the fallback for any phrase without a recording. A device voice is the most human male one
 * for the language (voices.ts), slightly lower pitched. Without one it stays silent rather
 * than mispronounce: Azerbaijani read by an English voice is gibberish.
 */
export interface VoiceConfig {
  /** Interface language key, e.g. "az": the folder of the recorded clips. */
  locale: string;
  /** BCP 47 tag, e.g. "az-AZ". */
  lang: string;
  /** Guard reminders; one is picked at random each time so it doesn't sound canned. */
  handsUp: readonly string[];
  /** Spoken names of punch numbers 1–6. */
  numbers: readonly string[];
  round: (n: number) => string;
  lastRound: string;
  rest: string;
  tenSeconds: string;
  done: string;
}

/** Settings value for the recorded neural voice (the default) and for "the device's best". */
export const VOICE_NEURAL = '';
export const VOICE_DEVICE = 'device';

const DEFAULT_VOICE: VoiceConfig = {
  locale: 'en',
  lang: 'en-US',
  handsUp: ['Hands up!'],
  numbers: ['one', 'two', 'three', 'four', 'five', 'six'],
  round: (n) => `Round ${n}`,
  lastRound: 'Last round',
  rest: 'Rest',
  tenSeconds: 'Ten seconds',
  done: 'Great work',
};

export type Announcement =
  { kind: 'round'; n: number; last: boolean } | { kind: 'rest' | 'tenSeconds' | 'done' };

/** A touch lower than the default reads as calmer and more like a coach. */
const COACH_PITCH = 0.9;

export class AudioCues {
  private ctx: AudioContext | null = null;
  private lastCueAt = -Infinity;
  private lastPhrase = -1;
  private voice: VoiceConfig = DEFAULT_VOICE;
  /** Voice chosen in settings: VOICE_NEURAL, VOICE_DEVICE or a device voice's name. */
  private preferredName = VOICE_NEURAL;
  private synthVoice: SpeechSynthesisVoice | null = null;
  private readonly clips = new VoiceClips();

  constructor(private readonly minIntervalMs = 2500) {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Voice lists load asynchronously in most browsers.
      window.speechSynthesis.addEventListener('voiceschanged', this.pickVoice);
    }
  }

  setVoice(voice: VoiceConfig, preferredName = VOICE_NEURAL): void {
    this.voice = voice;
    this.preferredName = preferredName;
    this.clips.setLocale(voice.locale);
    this.pickVoice();
  }

  private get neural(): boolean {
    return this.preferredName === VOICE_NEURAL;
  }

  /** The recorded clip when the neural voice is chosen and has it; else the device voice. */
  private speak(clip: string, text: string, rate: number, delaySec = 0): void {
    if (this.neural && this.clips.play(clip, delaySec)) return;
    this.say(text, rate);
  }

  /** Must be called from a user gesture (browsers block audio until then). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
      this.clips.attach(this.ctx);
    } catch {
      this.ctx = null;
    }
  }

  handsUp(): void {
    const now = performance.now();
    if (now - this.lastCueAt < this.minIntervalMs) return;
    this.lastCueAt = now;
    this.tones([880, 1320], 0.09);
    const i = this.nextPhrase();
    this.speak(clipIds.handsUp(i), this.voice.handsUp[i] ?? '', 1.1, 0.18);
  }

  /** Calls a combination by its punch numbers, the way a coach does: short, with beats. */
  callCombo(combo: readonly number[]): void {
    this.tones([660], 0.22);
    const words = combo.map((n) => this.voice.numbers[n - 1] ?? String(n));
    // Recorded as one phrase, so it flows like a coach's call, right after the call tone.
    this.speak(clipIds.combo(combo), words.join(', '), 1.15, 0.22);
  }

  /** "Round two!", "Rest.", "Ten seconds!", "Great work!" — the coach's voice for the clock. */
  announce(a: Announcement, delaySec = 0): void {
    const v = this.voice;
    if (a.kind === 'round') {
      if (a.last) this.speak(clipIds.lastRound, v.lastRound, 1.05, delaySec);
      else this.speak(clipIds.round(a.n), v.round(a.n), 1.05, delaySec);
    } else {
      const id = a.kind === 'tenSeconds' ? clipIds.tenSeconds : clipIds[a.kind];
      this.speak(id, v[a.kind], 1.05, delaySec);
    }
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
    this.speak(clipIds.test, text, 1.05, 0.05);
  }

  /** Index of the next guard reminder: random, never the same one twice in a row. */
  private nextPhrase(): number {
    const n = this.voice.handsUp.length;
    if (n <= 1) return 0;
    let i = Math.floor(Math.random() * n);
    if (i === this.lastPhrase) i = (i + 1) % n;
    this.lastPhrase = i;
    return i;
  }

  private readonly pickVoice = (): void => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const ranked = rankVoices(window.speechSynthesis.getVoices(), this.voice.lang);
    // A named device voice if chosen; otherwise the best one (also the neural voice's fallback).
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
    this.clips.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
