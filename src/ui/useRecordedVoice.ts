import { useEffect, useState } from 'react';
import { hasRecordedVoice } from '../app/voiceClips';

/** Whether BoxVision's recorded neural voice is complete for a language (see voiceClips.ts). */
export function useRecordedVoice(locale: string): boolean {
  const [ready, setReady] = useState<{ locale: string; ok: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    void hasRecordedVoice(locale).then((ok) => {
      if (alive) setReady({ locale, ok });
    });
    return () => {
      alive = false;
    };
  }, [locale]);
  return ready?.locale === locale && ready.ok;
}
