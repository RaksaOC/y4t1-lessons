"""Step 2: record every paragraph with Kokoro, for each voice, and write the per-page lists.

Reads .tts-audio/units.json (from export.py). For each voice writes
  .tts-audio/<voice>/<id>.mp3   the audio (mono, 24 kHz, 32 kbit/s)
  .tts-audio/<voice>/<id>.json  [length, [start of each word]] in 1/100 s
  .tts-audio/<voice>/<page>.json  {"u": {id: [length, [word starts]]}} for that page
Paragraphs already recorded are skipped, so after editing a page only the changed ones are made.

    python tools/tts/record.py                       # all 8 voices
    python tools/tts/record.py af_heart bm_george    # some voices
    python tools/tts/record.py --lists               # only rewrite the per-page lists
Env: TTS_DEVICE=cpu|mps, TTS_THREADS=3, TTS_REVERSE=1 (work from the last paragraph back, to help
another process on the same voice). On an M2 Pro, one GPU process plus one CPU process is fastest;
more processes only fight over memory.
"""
import json, os, re, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / ".tts-audio"
# must match VOICES in public/tts.js
VOICES = ["af_heart", "af_bella", "bf_emma", "bf_isabella", "am_michael", "am_fenrir", "bm_george", "bm_fable"]
RATE = 24000
WORD = re.compile(r"\S+")


def word_times(text, toks):
    """Start time of each \\S+ word of text, from Kokoro's tokens [(token text, start seconds)]."""
    words = [(m.start(), m.end()) for m in WORD.finditer(text)]
    starts = [None] * len(words)
    cur = wi = 0
    for tt, st in toks:
        if not tt or st is None:
            continue
        j = text.find(tt, cur)
        if j < 0 or j - cur > 80:
            continue
        cur = j + len(tt)
        while wi < len(words) and words[wi][1] <= j:
            wi += 1
        if wi < len(words) and words[wi][0] <= j and starts[wi] is None:
            starts[wi] = st
    # words Kokoro didn't name (rare): place them between their neighbours by character position
    known = [(words[i][0], s) for i, s in enumerate(starts) if s is not None]
    if not known:
        return None
    k = 0
    for i, s in enumerate(starts):
        if s is not None:
            continue
        c = words[i][0]
        while k + 1 < len(known) and known[k + 1][0] <= c:
            k += 1
        a = known[k] if known[k][0] <= c else (0, 0.0)
        b = next((x for x in known if x[0] > c), None)
        starts[i] = a[1] if b is None else a[1] + (b[1] - a[1]) * (c - a[0]) / max(1, b[0] - a[0])
    for i in range(1, len(starts)):  # never go back in time
        starts[i] = max(starts[i], starts[i - 1])
    return starts


def encode(audio, path):
    tmp = path.with_suffix(".part.mp3")
    for attempt in range(3):  # ffmpeg very rarely dies under memory pressure; try again
        r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:",
                            "-c:a", "libmp3lame", "-b:a", "32k", "-ar", str(RATE), str(tmp)], input=audio.tobytes())
        if r.returncode == 0:
            tmp.rename(path)
            return
        time.sleep(2)
    raise RuntimeError(f"ffmpeg failed ({r.returncode}) for {path.name}")


def record(voices, units):
    import numpy as np, torch
    from kokoro import KModel, KPipeline
    torch.set_num_threads(int(os.environ.get("TTS_THREADS", "3")))
    device = os.environ.get("TTS_DEVICE", "cpu")  # "mps" uses the Apple GPU (set PYTORCH_ENABLE_MPS_FALLBACK=1)
    model = KModel(repo_id="hexgrad/Kokoro-82M").to(device).eval()
    pipes = {}
    todo = {}
    for page in units.values():
        for u in page:
            todo[u["id"]] = u
    for v in voices:
        lang = v[0]
        if lang not in pipes:
            pipes[lang] = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M", model=model)
        d = OUT / v
        d.mkdir(parents=True, exist_ok=True)
        left = [u for u in todo.values() if not (d / (u["id"] + ".json")).exists()]
        if os.environ.get("TTS_REVERSE"):  # a helper process works from the end, so two can share a voice
            left.reverse()
        print(f"{v}: {len(left)} of {len(todo)} paragraphs to record", flush=True)
        t0, secs = time.time(), 0.0
        failed = 0
        for n, u in enumerate(left, 1):
            if (d / (u["id"] + ".json")).exists():  # another process got there first
                continue
            try:
                secs += one(pipes[lang], v, d, u)
                if device == "mps":
                    torch.mps.empty_cache()  # otherwise the GPU cache grows with every new length and memory runs out
            except Exception as e:  # leave it for the next run; that paragraph uses the device voice until then
                failed += 1
                print(f"  failed {u['id']}: {e}", flush=True)
            if n % 50 == 0 or n == len(left):
                el = time.time() - t0
                print(f"  {v} {n}/{len(left)}  {secs/60:.0f} min of audio in {el/60:.1f} min ({secs/max(el,1e-6):.1f}x)" + (f", {failed} failed" if failed else ""), flush=True)
        write_lists([v], units)


def one(pipe, v, d, u):
    """Record one paragraph; returns its length in seconds."""
    import numpy as np
    parts, toks, off = [], [], 0.0
    for r in pipe(u["text"], voice=v, speed=1):
        a = r.audio.detach().cpu().numpy() if hasattr(r.audio, "detach") else np.asarray(r.audio)
        for t in r.tokens or []:
            toks.append((t.text, None if t.start_ts is None else off + t.start_ts))
        parts.append(a)
        off += len(a) / RATE
    if not parts:
        print(f"  skipped (no audio): {u['text'][:60]!r}", flush=True)
        return 0.0
    audio = np.concatenate(parts).astype(np.float32)
    ws = word_times(u["text"], toks)
    if ws is not None and len(ws) != u["words"]:
        ws = None
    encode(audio, d / (u["id"] + ".mp3"))
    dur = len(audio) / RATE
    (d / (u["id"] + ".json")).write_text(json.dumps([round(dur * 100), [round(x * 100) for x in ws] if ws else []]))
    return dur


def write_lists(voices, units):
    for v in voices:
        d = OUT / v
        for page, us in units.items():
            out, missing = {}, 0
            for u in us:
                f = d / (u["id"] + ".json")
                if f.exists() and (d / (u["id"] + ".mp3")).exists():
                    out[u["id"]] = json.loads(f.read_text())
                else:
                    missing += 1
            (d / (page + ".json")).write_text(json.dumps({"v": 1, "voice": v, "u": out}, separators=(",", ":")))
            print(f"{v}/{page}.json: {len(out)} recorded" + (f", {missing} missing" if missing else ""), flush=True)


def main():
    args = sys.argv[1:]
    units = json.loads((OUT / "units.json").read_text())
    if "--lists" in args:
        write_lists([a for a in args if a != "--lists"] or VOICES, units)
        return
    bad = [a for a in args if a not in VOICES]
    if bad:
        sys.exit(f"unknown voice {bad}; use {VOICES}")
    record(args or VOICES, units)


if __name__ == "__main__":
    main()
