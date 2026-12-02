import { useEffect, useState } from 'react';
import { rankVoices } from '../app/voices';

export interface VoiceOption {
  name: string;
  /** "Dmitry (Natural)" instead of "Microsoft Dmitry Online (Natural) - Russian (Russia)". */
  label: string;
}

const shortLabel = (name: string): string =>
  name
    .replace(/^(Microsoft|Google|Apple)\s+/i, '')
    .replace(/\s+Online/i, '')
    .replace(/\s+-\s+.*$/, '')
    .trim();

/** Voices the device has for a language, best coach voice first; updates as voices load. */
export function useVoices(lang: string): VoiceOption[] {
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const update = (): void => {
      setVoices(
        rankVoices(window.speechSynthesis.getVoices(), lang).map((v) => ({
          name: v.name,
          label: shortLabel(v.name),
        })),
      );
    };
    update();
    window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', update);
    };
  }, [lang]);
  return voices;
}
