/**
 * The coach's own voice: short phrases synthesized once with Microsoft's neural voices
 * (scripts/make_voice.py) and shipped as MP3 files in public/voice/<locale>/. Played through
 * Web Audio, so a combination starts exactly after its bell, and the same human voice is heard
 * on every phone, offline and in mainland China, whatever voices the device has.
 *
 * Files are fetched when a language is chosen (about 300 kB per language) and decoded once
 * audio is allowed (the first tap). A phrase that isn't available returns false, and the
 * caller falls back to the device's speech engine.
 */
interface Manifest {
  locales: Record<string, { voice: string; complete?: boolean; ids: string[] } | undefined>;
}

const asset = (path: string): string => new URL(path, document.baseURI).href;

let manifestRequest: Promise<Manifest | null> | null = null;
const loadManifest = (): Promise<Manifest | null> => {
  manifestRequest ??= fetch(asset('voice/manifest.json'))
    .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null))
    .catch(() => null);
  return manifestRequest;
};

/**
 * Whether a language has its full recorded set. A partial set is not used: half one voice and
 * half another sounds worse than one consistent device voice.
 */
export async function hasRecordedVoice(locale: string): Promise<boolean> {
  const entry = (await loadManifest())?.locales[locale];
  return entry?.complete === true;
}

export class VoiceClips {
  private locale = '';
  private raw = new Map<string, Promise<ArrayBuffer | null>>();
  private decoded = new Map<string, AudioBuffer>();
  private decoding = new Map<string, Promise<AudioBuffer | null>>();
  private ctx: AudioContext | null = null;
  private current: AudioBufferSourceNode | null = null;

  /** Starts fetching the clips of a language (call when the interface language changes). */
  setLocale(locale: string): void {
    if (locale === this.locale) return;
    this.locale = locale;
    this.raw.clear();
    this.decoded.clear();
    this.decoding.clear();
    void this.fetchAll(locale);
  }

  /** Gives the clips an audio context (created on the first tap) and decodes them. */
  attach(ctx: AudioContext): void {
    this.ctx = ctx;
    for (const id of this.raw.keys()) void this.decode(id);
  }

  /**
   * Plays a clip `delaySec` from now, cutting off the previous phrase (a coach doesn't talk
   * over himself). Returns false when the clip isn't available, so the caller can speak instead.
   */
  play(id: string, delaySec = 0): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.raw.has(id)) return false;
    const start = (buffer: AudioBuffer | null): void => {
      if (!buffer || this.ctx !== ctx) return;
      this.stop();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(ctx.currentTime + delaySec);
      this.current = source;
    };
    const ready = this.decoded.get(id);
    if (ready) start(ready);
    else void this.decode(id).then(start);
    return true;
  }

  stop(): void {
    try {
      this.current?.stop();
    } catch {
      // Already finished.
    }
    this.current = null;
  }

  private async fetchAll(locale: string): Promise<void> {
    const entry = (await loadManifest())?.locales[locale];
    const ids = entry?.complete === true ? entry.ids : [];
    if (locale !== this.locale) return;
    for (const id of ids) {
      const req = fetch(asset(`voice/${locale}/${id}.mp3`))
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .catch(() => null);
      this.raw.set(id, req);
      if (this.ctx) void this.decode(id);
    }
  }

  private decode(id: string): Promise<AudioBuffer | null> {
    const ctx = this.ctx;
    const raw = this.raw.get(id);
    if (!ctx || !raw) return Promise.resolve(null);
    let job = this.decoding.get(id);
    if (!job) {
      job = raw
        .then((bytes) => (bytes ? ctx.decodeAudioData(bytes.slice(0)) : null))
        .then((buffer) => {
          if (buffer) this.decoded.set(id, buffer);
          return buffer;
        })
        .catch(() => null);
      this.decoding.set(id, job);
    }
    return job;
  }
}
