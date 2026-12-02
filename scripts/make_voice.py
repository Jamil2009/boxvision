"""
Synthesizes the coach's phrases once with Microsoft's neural voices (through edge-tts) and
saves them as small MP3 files the app ships with, so the voice is the same human voice on
every phone, offline and in mainland China, whatever voices the device has.

    npx tsx scripts/voice-phrases.ts        # the phrases, from the app's own dictionaries
    python scripts/make_voice.py            # -> public/voice/<locale>/<id>.mp3 + manifest

Needs `pip install edge-tts` and an internet connection while generating (the phrase texts
go to Microsoft's speech service; nothing about the athlete does). Existing files are kept
unless --force is given.
"""
import asyncio
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
PHRASES = ROOT / 'scripts' / 'voice' / 'phrases.json'
OUT = ROOT / 'public' / 'voice'
# A coach talks a little faster than a narrator; combinations and guard calls faster still.
RATE = '+5%'
FAST_RATE = '+18%'
# One request at a time with a pause: the service drops connections when asked too fast.
PARALLEL = 1
PAUSE_SEC = 0.8
# A failed request can leave an empty file behind; anything this small is not a clip.
MIN_BYTES = 1024


def is_clip(path):
    return path.exists() and path.stat().st_size >= MIN_BYTES


async def synth(sem, voice, item, path, force):
    if is_clip(path) and not force:
        return 'kept'
    async with sem:
        rate = FAST_RATE if item.get('fast') else RATE
        for attempt in range(5):
            try:
                await edge_tts.Communicate(item['text'], voice, rate=rate).save(str(path))
                if not is_clip(path):
                    raise RuntimeError('empty audio')
                await asyncio.sleep(PAUSE_SEC)
                return 'made'
            except Exception as err:  # network hiccup or rate limit: back off, retry, report
                path.unlink(missing_ok=True)
                if attempt == 4:
                    print(f'  FAILED {path.parent.name}/{path.name}: {err}', file=sys.stderr)
                    return 'failed'
                await asyncio.sleep(3 * (attempt + 1))


async def main():
    force = '--force' in sys.argv
    if '--manifest-only' in sys.argv:  # rebuild the manifest from the files, synthesize nothing
        global synth

        async def synth(sem, voice, item, path, force):  # noqa: F811
            return 'kept' if is_clip(path) else 'failed'
    data = json.loads(PHRASES.read_text(encoding='utf8'))
    sem = asyncio.Semaphore(PARALLEL)
    manifest = {'locales': {}}
    for locale, spec in data.items():
        folder = OUT / locale
        folder.mkdir(parents=True, exist_ok=True)
        jobs = [synth(sem, spec['voice'], item, folder / f"{item['id']}.mp3", force) for item in spec['items']]
        results = await asyncio.gather(*jobs)
        # Whatever is really on disk, so a rerun reports the true state.
        ok = [it['id'] for it in spec['items'] if is_clip(folder / f"{it['id']}.mp3")]
        # The app uses the recorded voice for a language only when every phrase exists:
        # half one voice and half another sounds worse than one consistent voice.
        complete = len(ok) == len(spec['items'])
        manifest['locales'][locale] = {'voice': spec['voice'], 'complete': complete, 'ids': ok}
        made = results.count('made')
        print(f"{locale}: {len(ok)}/{len(results)} clips ({made} new) with {spec['voice']}")
    (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding='utf8')


if __name__ == '__main__':
    asyncio.run(main())
