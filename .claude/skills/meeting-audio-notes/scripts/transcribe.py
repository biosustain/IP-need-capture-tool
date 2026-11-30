#!/usr/bin/env python3
"""Normalize a phone/laptop audio file and transcribe it with a local engine.

Exit codes: 0 ok, 2 audio unreadable / ffmpeg missing, 3 no transcription engine,
4 no model chosen (non-interactive run without --model).
"""
import argparse, os, re, shutil, subprocess, sys, tempfile, time

DEFAULT_DIR = os.environ.get("MEETING_AUDIO_DIR", "/Users/dinghe/Project/whisper")
AUDIO_EXT = {".m4a", ".mp3", ".wav", ".webm", ".mp4", ".mov", ".ogg", ".opus", ".flac", ".aac", ".amr", ".caf", ".wma", ".3gp"}


def list_audio(folder):
    folder = os.path.expanduser(folder)
    if not os.path.isdir(folder):
        print(f"Folder not found or not reachable: {folder}", file=sys.stderr)
        sys.exit(2)
    files = [f for f in os.listdir(folder) if os.path.splitext(f)[1].lower() in AUDIO_EXT]
    files.sort(key=lambda f: os.path.getmtime(os.path.join(folder, f)), reverse=True)
    if not files:
        print(f"No audio files in {folder}", file=sys.stderr)
        sys.exit(2)
    print(f"Audio files in {folder} (newest first):")
    for i, f in enumerate(files, 1):
        path = os.path.join(folder, f)
        mb = os.path.getsize(path) / 1e6
        when = time.strftime("%Y-%m-%d %H:%M", time.localtime(os.path.getmtime(path)))
        print(f"{i:>3}. {f}  ({mb:.1f} MB, {when})")


def mmss(seconds):
    s = int(seconds)
    return f"[{s // 60:02d}:{s % 60:02d}]" if s < 3600 else f"[{s // 3600}:{(s % 3600) // 60:02d}:{s % 60:02d}]"


def fmt_dur(seconds):
    s = int(round(seconds))
    return f"{s // 3600}:{(s % 3600) // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60:02d}:{s % 60:02d}"


class Progress:
    """Progress bar + ETA on stderr. Redraws in place on a terminal, prints a line per ~10% otherwise."""

    def __init__(self, total=None):
        self.total = total if total and total > 0 else None
        self.t0 = time.time()
        self.tty = sys.stderr.isatty()
        self.last_print, self.last_step = 0.0, -1

    def update(self, done):
        now = time.time()
        elapsed = now - self.t0
        if self.total:
            frac = max(0.0, min(done / self.total, 1.0))
            eta = elapsed * (1 - frac) / frac if frac >= 0.03 else None
            filled = int(frac * 20)
            line = (f"[{'█' * filled}{'░' * (20 - filled)}] {int(frac * 100):3d}%  "
                    f"{fmt_dur(done)} / {fmt_dur(self.total)} audio  elapsed {fmt_dur(elapsed)}  "
                    f"ETA {'~' + fmt_dur(eta) if eta is not None else 'estimating...'}")
            step = int(frac * 10)
        else:
            line = f"transcribed {fmt_dur(done)} of audio  elapsed {fmt_dur(elapsed)}"
            step = int(elapsed // 30)
        if self.tty:
            sys.stderr.write("\r" + line + "    ")
            sys.stderr.flush()
        elif step != self.last_step or now - self.last_print >= 30:
            print(line, file=sys.stderr)
            self.last_step, self.last_print = step, now

    def close(self):
        elapsed = time.time() - self.t0
        if self.total:
            self.update(self.total)
        if self.tty:
            sys.stderr.write("\n")
        speed = f" ({self.total / elapsed:.1f}x real time)" if self.total and elapsed > 0 else ""
        print(f"Transcription finished in {fmt_dur(elapsed)}{speed}.", file=sys.stderr)


def find_ffmpeg():
    """System ffmpeg, then common Homebrew paths, then a copy bundled in the venv."""
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    for cand in ("/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"):
        if os.path.exists(cand):
            return cand
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def normalize(src, dst):
    """Convert to 16 kHz mono WAV. Returns False if no ffmpeg is available."""
    exe = find_ffmpeg()
    if not exe:
        return False
    r = subprocess.run(
        [exe, "-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", dst],
        capture_output=True, text=True,
    )
    if r.returncode != 0:
        print("ffmpeg could not read the audio:\n" + r.stderr[-500:], file=sys.stderr)
        sys.exit(2)
    return True


def _load_wav(path):
    """Read our normalized 16 kHz mono 16-bit WAV as a float32 array, or None if it is anything else."""
    try:
        import wave
        import numpy as np
        with wave.open(path, "rb") as w:
            if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (16000, 1, 2):
                return None
            raw = w.readframes(w.getnframes())
        return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    except Exception:
        return None


SKILL_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def find_glossary(explicit, audio_path):
    """--glossary PATH, else $MEETING_GLOSSARY, else glossary.txt next to the audio, in the audio folder, or in the skill."""
    if explicit:
        path = os.path.expanduser(explicit)
        if not os.path.isfile(path):
            print(f"Glossary file not found: {path}", file=sys.stderr)
            sys.exit(2)
        return path
    for cand in (os.environ.get("MEETING_GLOSSARY"),
                 os.path.join(os.path.dirname(os.path.abspath(audio_path)), "glossary.txt"),
                 os.path.join(DEFAULT_DIR, "glossary.txt"),
                 os.path.join(SKILL_DIR, "glossary.txt")):
        if cand and os.path.isfile(os.path.expanduser(cand)):
            return os.path.expanduser(cand)
    return None


def load_glossary(path):
    """Returns (groups, fixes).
    groups: {name: [terms]} in file order. Lines before any [header] belong to 'core'.
    fixes:  [(wrong, right)] from 'wrong => right' lines, from every group.
    '#' starts a comment."""
    groups, fixes, cur = {"core": []}, [], "core"
    for line in open(path, encoding="utf-8"):
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        m = re.match(r"^\[([^\]]+)\]$", line)
        if m:
            cur = m.group(1).strip().lower()
            groups.setdefault(cur, [])
        elif "=>" in line:
            wrong, right = (x.strip() for x in line.split("=>", 1))
            if wrong and right:
                fixes.append((wrong, right))
                groups[cur].append(right)
        else:
            groups[cur].append(line)
    return groups, fixes


def select_terms(groups, topics):
    """Terms for Whisper's prompt: [core] first, then each requested topic, de-duplicated."""
    names = ["core"] + [x for x in topics if x != "core"]
    seen, out = set(), []
    for n in names:
        for term in groups.get(n, []):
            if term.lower() not in seen:
                seen.add(term.lower())
                out.append(term)
    return out


def build_prompt(terms, limit=800):
    """Whisper keeps only the last ~220 tokens of a prompt, so pre-trim to ~800 characters.
    Earlier terms (core first) are kept. Returns (prompt, dropped_terms)."""
    if not terms:
        return None, []
    kept, size = [], len("Glossary: .")
    for i, x in enumerate(terms):
        if size + len(x) + 2 > limit:
            return "Glossary: " + ", ".join(kept) + ".", terms[i:]
        kept.append(x)
        size += len(x) + 2
    return "Glossary: " + ", ".join(kept) + ".", []


STOPWORDS = set("a an the and or but of to in on at for with is are was were be been it its this that these those "
                "i you he she we they my your our their me him her us them so if as by from not no yes yeah okay um uh "
                "mm mhm hmm huh oh ah".split())


def suggest_fixes(segs, groups, fixes, threshold=0.75):
    """Find wording in the transcript that closely resembles a glossary term but is not exactly it.
    Returns [(wrong_as_written, right, similarity, count, first_ts)], best first."""
    from difflib import SequenceMatcher
    squash = lambda s: re.sub(r"[\W_]+", "", s.lower())
    known_wrong = {squash(w) for w, _ in fixes}
    all_terms = {x for v in groups.values() for x in v}
    exact = {squash(x) for x in all_terms}
    parts = {squash(w) for x in all_terms if len(x.split()) > 1 for w in x.split()}  # e.g. "foundry" from "DNA Foundry"
    terms = sorted((x for x in all_terms if len(squash(x)) >= 4), key=str.lower)

    toks = []  # (normalized, as written, timestamp)
    for ts, text in segs:
        for m in re.finditer(r"[A-Za-z0-9][A-Za-z0-9'\-]*", text):
            toks.append((m.group(0).lower().replace("'", ""), m.group(0), ts))

    cands = {}  # normalized phrase -> [as written, count, first timestamp]
    for n in range(1, 5):
        for i in range(len(toks) - n + 1):
            w = toks[i:i + n]
            norm = [x[0] for x in w]
            key = " ".join(norm)
            # skip fillers and matches padded with a stopword ("in data catalog", "uh DNA Foundry")
            if norm[0] in STOPWORDS or norm[-1] in STOPWORDS or len(squash(key)) < 3:
                continue
            if squash(key) in known_wrong or squash(key) in exact or (n == 1 and squash(key) in parts):
                continue
            if any(squash(" ".join(norm[a:b])) in exact for a in range(n) for b in range(a + 1, n + 1) if b - a < n):
                continue  # window already contains a correct term plus neighbouring words
            e = cands.get(key)
            if e:
                e[1] += 1
            else:
                cands[key] = [" ".join(x[1] for x in w), 1, w[0][2]]

    buckets = {}  # (word count, squashed length) -> keys
    for key in cands:
        buckets.setdefault((key.count(" ") + 1, len(squash(key))), []).append(key)

    best = {}  # candidate -> (similarity, term)
    sm = SequenceMatcher(None, autojunk=False)
    for term in terms:
        k, ts_, L = len(term.split()), squash(term), len(squash(term))
        sm.set_seq2(ts_)
        for n in {max(1, k - 1), k, k + 1}:
            for ln in range(max(3, L - 3), L + 4):
                for key in buckets.get((n, ln), ()):
                    sm.set_seq1(squash(key))
                    if sm.real_quick_ratio() < threshold or sm.quick_ratio() < threshold:
                        continue
                    r = sm.ratio()
                    if r >= threshold and r > best.get(key, (0, ""))[0]:
                        best[key] = (r, term)
    def tighter_exists(key, r, term):
        w = key.split()
        for a in range(len(w)):
            for b in range(a + 1, len(w) + 1):
                sub = " ".join(w[a:b])
                if sub != key and sub in best and best[sub][1] == term and best[sub][0] >= r:
                    return True
        return False

    out = [(cands[k][0], term, r, cands[k][1], cands[k][2]) for k, (r, term) in best.items()
           if not tighter_exists(k, r, term)]
    out.sort(key=lambda x: (-x[2], -x[3]))
    return out


def write_suggestions(sugs, source_name, path, show=15):
    if not sugs:
        print("Glossary check: no near-misses found.", file=sys.stderr)
        return
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"# Possible glossary fixes from {source_name}. Review, then copy the ones you accept\n"
                f"# into your glossary.txt (e.g. under [fixes]). Delete wrong guesses.\n")
        for wrong, right, r, n, ts in sugs:
            f.write(f"{wrong} => {right}    # {n}x, first {mmss(ts)}, similarity {r:.2f}\n")
    print(f"\nGlossary check: {len(sugs)} possible fix(es) for review (saved to {path}). Top matches:", file=sys.stderr)
    for wrong, right, r, n, ts in sugs[:show]:
        print(f"  {wrong}  ->  {right}   ({n}x, first {mmss(ts)}, {r:.2f})", file=sys.stderr)


def read_transcript(path):
    segs = []
    for line in open(path, encoding="utf-8"):
        m = re.match(r"\[(?:(\d+):)?(\d+):(\d+)\]\s*(.*)", line)
        if m:
            segs.append((int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60 + int(m.group(3)), m.group(4).strip()))
    return segs


def apply_fixes(segs, fixes):
    if not fixes:
        return segs, 0
    count, out = 0, []
    for start, text in segs:
        for wrong, right in fixes:
            text, n = re.subn(r"(?<!\w)" + re.escape(wrong) + r"(?!\w)", right, text, flags=re.IGNORECASE)
            count += n
        out.append((start, text))
    return out, count


# Rough, static facts about each model. rel = cost relative to "base" (from OpenAI's published
# relative speeds), used to extrapolate a measured benchmark. ram_gb = approximate int8 memory.
MODELS = {
    "tiny":           dict(dl="~75 MB",  ram=0.5, rel=0.7,   pros="Fastest; tiny download.",
                           cons="Many errors; only for quick tests."),
    "base":           dict(dl="~145 MB", ram=0.6, rel=1.0,   pros="Very fast, small download.",
                           cons="Misses names and jargon; weak on accents."),
    "small":          dict(dl="~480 MB", ram=1.0, rel=1.75,  pros="Fast and light; fine for clear single-language speech.",
                           cons="More errors on names, jargon, accents and overlapping talk."),
    "medium":         dict(dl="~1.5 GB", ram=2.5, rel=3.5,   pros="Clearly better than small on hard audio.",
                           cons="Slower than turbo and usually no more accurate than it."),
    "large-v3-turbo": dict(dl="~1.6 GB", ram=2.0, rel=0.875, pros="Close to large-v3 accuracy at a fraction of the time; 99 languages.",
                           cons="Larger download; a little less accurate than large-v3 on some languages and noisy audio."),
    "large-v3":       dict(dl="~3 GB",   ram=3.5, rel=7.0,   pros="Most accurate Whisper model; best on noise, accents, non-English.",
                           cons="Slowest; large download; may be impractical on a CPU-only laptop."),
}


def hf_cached(name):
    hub = os.path.join(os.environ.get("HF_HOME", os.path.expanduser("~/.cache/huggingface")), "hub")
    try:
        return any(d.startswith("models--") and d.endswith("faster-whisper-" + name) for d in os.listdir(hub))
    except OSError:
        return False


def audio_profile(arr):
    import numpy as np
    dur = len(arr) / 16000
    rms = float(np.sqrt(np.mean(arr ** 2)) + 1e-9)
    frame = 800  # 50 ms
    n = len(arr) // frame
    if n >= 20:
        fr = np.sqrt(np.mean(arr[: n * frame].reshape(n, frame) ** 2, axis=1)) + 1e-9
        db = 20 * np.log10(fr)
        snr = float(np.percentile(db, 95) - np.percentile(db, 10))
    else:
        snr = None
    clip = float(np.mean(np.abs(arr) >= 0.999)) * 100
    label = "unknown" if snr is None else ("clean" if snr >= 30 else "fair" if snr >= 20 else "noisy")
    return dict(duration=dur, rms_db=20 * np.log10(rms), snr=snr, clip=clip, quality=label)


def hardware():
    import platform
    sysname, mach = platform.system(), platform.machine()
    ram = None
    try:
        ram = os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / 1e9
    except (ValueError, OSError, AttributeError):
        pass
    accel, desc = "cpu", f"{os.cpu_count()} CPU core(s)"
    if shutil.which("nvidia-smi"):
        r = subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"],
                           capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            accel, desc = "cuda", "NVIDIA GPU: " + r.stdout.strip().splitlines()[0]
    elif sysname == "Darwin" and mach == "arm64":
        accel, desc = "apple", "Apple Silicon (faster-whisper runs on the CPU cores)"
    return dict(accel=accel, desc=desc, ram=ram)


def benchmark(arr, language):
    """Time the 'base' model on a 30 s sample from the middle. Returns (speed_x_realtime, lang, prob)."""
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return None
    print("Benchmarking this machine with the 'base' model on a 30 s sample "
          "(the first run downloads ~145 MB)...", file=sys.stderr)
    mid = max(0, len(arr) // 2 - 15 * 16000)
    sample = arr[mid: mid + 30 * 16000]
    m = WhisperModel("base", compute_type="int8")
    t0 = time.time()
    gen, info = m.transcribe(sample, language=None, vad_filter=True)
    for _ in gen:
        pass
    elapsed = max(time.time() - t0, 0.01)
    return (len(sample) / 16000) / elapsed, getattr(info, "language", None), getattr(info, "language_probability", None)


def recommend(arr, language_hint=None):
    """Print suggestions and return (suggestion_names, suggested_name), or None if not possible."""
    prof, hw = audio_profile(arr), hardware()
    bench = benchmark(arr, language_hint)
    if bench is None:
        print("Cannot benchmark: faster-whisper is not installed (pip install faster-whisper).", file=sys.stderr)
        sys.exit(3)
    speed, lang, prob = bench
    lang = language_hint or lang or "unknown"
    dur = prof["duration"]

    def est(name):
        return dur / speed * MODELS[name]["rel"]

    def fits(name):
        return hw["ram"] is None or hw["ram"] >= 2 * MODELS[name]["ram"]

    snr = f"SNR ~{prof['snr']:.0f} dB" if prof["snr"] is not None else "SNR n/a"
    print("\n=== Recording ===")
    print(f"Length {fmt_dur(dur)}  |  language {lang}" + (f" ({prob * 100:.0f}%)" if prob and not language_hint else "")
          + f"  |  quality {prof['quality']} ({snr}, level {prof['rms_db']:.0f} dBFS)")
    if prof["clip"] > 0.1:
        print(f"Note: {prof['clip']:.1f}% of samples are clipped (recording too loud), which can hurt accuracy.")
    if prof["rms_db"] < -40:
        print("Note: the recording is very quiet; accuracy may suffer.")
    print(f"Machine: {hw['desc']}" + (f", {hw['ram']:.0f} GB RAM" if hw["ram"] else ""))
    print(f"Benchmark: 'base' ran at {speed:.1f}x real time here")

    print("\n=== All models (rough estimates, +/-50%) ===")
    print(f"{'model':<16}{'download':<10}{'est. time':<11}{'x audio':<9}note")
    for n, d in MODELS.items():
        note = "already downloaded" if hf_cached(n) else ""
        if not fits(n):
            note = (note + "; " if note else "") + "may not fit in RAM"
        print(f"{n:<16}{d['dl']:<10}{fmt_dur(est(n)):<11}{est(n) / dur:<9.2f}{note}")

    # Heuristic for which of the three suggestions fits this recording best.
    hard = prof["quality"] == "noisy" or lang != "en" or (prob is not None and prob < 0.8 and not language_hint)
    if not fits("large-v3-turbo"):
        suggested = "small"
    elif hard and fits("large-v3") and est("large-v3") <= 0.5 * dur:
        suggested = "large-v3"
    elif est("large-v3-turbo") <= (1.0 if hard else 0.75) * dur:
        suggested = "large-v3-turbo"
    else:
        suggested = "small"
    names = ["small", "large-v3-turbo", "large-v3"]
    tiers = {"small": "Fast", "large-v3-turbo": "Balanced", "large-v3": "Most accurate"}

    print("\n=== Suggestions ===")
    for i, n in enumerate(names, 1):
        d = MODELS[n]
        star = "  <- suggested for this recording" if n == suggested else ""
        print(f"\n{i}) {n}  [{tiers[n]}]{star}")
        print(f"   Estimated time ~{fmt_dur(est(n))} ({est(n) / dur:.2f}x the audio length); download {d['dl']}"
              + ("; already downloaded" if hf_cached(n) else ""))
        print(f"   Pros: {d['pros']}")
        print(f"   Cons: {d['cons']}")
        why = []
        if n == suggested:
            if hard:
                why.append("the recording looks demanding (" + ("noisy audio" if prof["quality"] == "noisy"
                           else "non-English or uncertain language" if lang != "en" else "uncertain language") + ")")
            else:
                why.append("clear audio, so extra model size buys little")
            why.append(f"finishes in about {fmt_dur(est(n))} on this machine")
        elif n == "large-v3" and est(n) > 0.5 * dur:
            why.append(f"would take about {est(n) / dur:.1f}x the recording length here")
        if not fits(n):
            why.append("RAM looks tight for this model")
        if why:
            print("   Why: " + "; ".join(why) + ".")
    print("\nAlso possible: tiny, base, medium (see the table). Hint: a glossary of domain terms "
          "usually fixes more errors than a bigger model.")
    return names, suggested


def ask_model(names, suggested):
    valid = list(MODELS)
    while True:
        ans = input(f"\nPick a model [1-{len(names)}, a model name, or Enter for {suggested}]: ").strip().lower()
        if not ans:
            return suggested
        if ans.isdigit() and 1 <= int(ans) <= len(names):
            return names[int(ans) - 1]
        if ans in valid:
            return ans
        print("Not recognised. Options: " + ", ".join(valid))


def with_faster_whisper(audio, model, language, prompt=None):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return None
    # Pass an array when we can: this bypasses faster-whisper's own PyAV decoder, which
    # breaks with PyAV >= 19 ("unexpected keyword argument 'metadata_errors'").
    arr = _load_wav(audio) if audio.lower().endswith(".wav") else None
    total = len(arr) / 16000 if arr is not None else None
    if total:
        print(f"Audio length {fmt_dur(total)}.", file=sys.stderr)
    print(f"Loading model '{model}' (the first run downloads it and needs internet)...", file=sys.stderr)
    m = WhisperModel(model, compute_type="int8")
    try:
        gen, info = m.transcribe(arr if arr is not None else audio, language=language, vad_filter=True,
                                 initial_prompt=prompt)
        total = total or getattr(info, "duration", None)
        prog = Progress(total)
        prog.update(0)
        out = []
        for s in gen:
            out.append((s.start, s.text.strip()))
            prog.update(s.end)
        prog.close()
        return out
    except TypeError as e:
        if "metadata_errors" in str(e):
            print("faster-whisper's decoder is incompatible with your PyAV version.\n"
                  "Fix: install ffmpeg (brew install ffmpeg, or pip install imageio-ffmpeg)\n"
                  "     or: pip install \"av<19\"", file=sys.stderr)
            sys.exit(2)
        raise


def with_openai_whisper(wav, model, language, prompt=None):
    try:
        import whisper
    except ImportError:
        return None
    res = whisper.load_model(model).transcribe(wav, language=language, verbose=False, initial_prompt=prompt)  # verbose=False shows its own progress bar
    return [(s["start"], s["text"].strip()) for s in res["segments"]]


def with_whisper_cpp(wav, model, language, prompt=None):
    exe = shutil.which("whisper-cli") or shutil.which("whisper-cpp")
    model_path = os.environ.get("WHISPER_CPP_MODEL")
    if not exe or not model_path:
        return None
    cmd = [exe, "-m", model_path, "-f", wav, "-pp"]
    if language:
        cmd += ["-l", language]
    if prompt:
        cmd += ["--prompt", prompt]
    print("Running whisper.cpp (no live progress available)...", file=sys.stderr)
    t0 = time.time()
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    print(f"Transcription finished in {fmt_dur(time.time() - t0)}.", file=sys.stderr)
    segs = []
    for line in out.splitlines():
        if line.startswith("[") and "]" in line:
            stamp, text = line.split("]", 1)
            try:
                h, m, s = stamp.strip("[ ").split(" --> ")[0].split(":")
                segs.append((int(h) * 3600 + int(m) * 60 + float(s), text.strip()))
            except ValueError:
                continue
    return segs or None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio", nargs="?", help="exact audio file to transcribe")
    ap.add_argument("--list", nargs="?", const=DEFAULT_DIR, metavar="FOLDER",
                    help=f"list audio files in FOLDER (default {DEFAULT_DIR}) and exit")
    ap.add_argument("--out", default=None, help="default: <audio file>.transcript.txt next to the audio")
    ap.add_argument("--model", default=None,
                    help="tiny/base/small/medium/large-v3-turbo/large-v3. If omitted, you are asked to pick one.")
    ap.add_argument("--glossary", default=None, metavar="FILE",
                    help="glossary of your terms (one per line; 'wrong => right' also fixes the transcript). "
                         "Default: glossary.txt next to the audio, in the audio folder, or in the skill folder")
    ap.add_argument("--suggest-from", default=None, metavar="TRANSCRIPT",
                    help="no audio: compare an existing transcript with the glossary and list near-miss fixes")
    ap.add_argument("--no-suggest", action="store_true", help="skip the glossary near-miss check after transcribing")
    ap.add_argument("--topics", default=None, metavar="A,B",
                    help="extra glossary sections [A], [B] to send to Whisper besides [core] (see glossary.example.txt)")
    ap.add_argument("--recommend", action="store_true",
                    help="analyze the audio and this machine, print model suggestions with pros/cons, then exit")
    ap.add_argument("--language", default=None, help="ISO code, e.g. en, da; auto-detect if omitted")
    a = ap.parse_args()

    if a.list is not None:
        list_audio(a.list)
        return
    if a.suggest_from:
        src = os.path.expanduser(a.suggest_from)
        gpath = find_glossary(a.glossary, src)
        if not os.path.isfile(src) or not gpath:
            print("Need an existing transcript (--suggest-from) and a glossary (--glossary or glossary.txt nearby).",
                  file=sys.stderr)
            sys.exit(2)
        groups, fixes = load_glossary(gpath)
        write_suggestions(suggest_fixes(read_transcript(src), groups, fixes), os.path.basename(src),
                          src + ".glossary-suggestions.txt")
        return
    if not a.audio:
        print("No audio file given. Run with --list to see files, then pass the exact file.", file=sys.stderr)
        sys.exit(2)
    a.audio = os.path.expanduser(a.audio)
    if not a.out:
        a.out = a.audio + ".transcript.txt"

    if not os.path.exists(a.audio):
        print(f"File not found: {a.audio}", file=sys.stderr)
        sys.exit(2)

    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "audio.wav")
        print("Converting audio...", file=sys.stderr)
        converted = normalize(a.audio, wav)
        arr = _load_wav(wav) if converted else None

        if a.recommend or not a.model:
            if arr is None:
                if a.recommend:
                    print("--recommend needs ffmpeg to read the audio (brew install ffmpeg, "
                          "or pip install imageio-ffmpeg).", file=sys.stderr)
                    sys.exit(2)
            elif a.recommend or sys.stdin.isatty():
                names, suggested = recommend(arr, a.language)
                if a.recommend:
                    return
                a.model = ask_model(names, suggested)
        if not a.model:
            if sys.stdin.isatty():
                a.model = input("Model (tiny/base/small/medium/large-v3-turbo/large-v3): ").strip() or "small"
            else:
                print("No model chosen. Run with --recommend, show the suggestions to the user, ask them to pick, "
                      "then rerun with --model <name>.", file=sys.stderr)
                sys.exit(4)
        print(f"Using model '{a.model}'.", file=sys.stderr)

        prompt, fixes = None, []
        gpath = find_glossary(a.glossary, a.audio)
        if gpath:
            groups, fixes = load_glossary(gpath)
            topics = [x.strip().lower() for x in (a.topics or "").split(",") if x.strip()]
            for x in topics:
                if x not in groups:
                    print(f"Glossary topic [{x}] not found in {gpath}.", file=sys.stderr)
            terms = select_terms(groups, topics)
            prompt, dropped = build_prompt(terms)
            total = sum(len(v) for v in groups.values())
            print(f"Using glossary {gpath}: {total} terms in file, {len(terms) - len(dropped)} sent to Whisper "
                  f"([core]{''.join(', [' + x + ']' for x in topics if x in groups)}), {len(fixes)} replacements.",
                  file=sys.stderr)
            others = [f"{k} ({len(v)})" for k, v in groups.items() if k not in ("core", "fixes") and k not in topics and v]
            if others:
                print("Other topics you can add with --topics: " + ", ".join(others), file=sys.stderr)
            if dropped:
                print(f"Whisper's prompt only fits ~200 tokens: left out {len(dropped)} terms "
                      f"(first: {', '.join(dropped[:3])}). Move key terms to [core] or use --topics.", file=sys.stderr)
        else:
            print("No glossary found (optional): put glossary.txt next to the audio to improve names and jargon.",
                  file=sys.stderr)

        if converted:
            source, engines = wav, (with_faster_whisper, with_openai_whisper, with_whisper_cpp)
        else:
            # No ffmpeg: faster-whisper can still decode the file itself (it bundles PyAV).
            print("ffmpeg not found; letting faster-whisper decode the file directly.", file=sys.stderr)
            source, engines = a.audio, (with_faster_whisper,)
        for engine in engines:
            segs = engine(source, a.model, a.language, prompt)
            if segs:
                segs, nfix = apply_fixes(segs, fixes)
                if fixes:
                    print(f"Glossary replacements applied: {nfix}.", file=sys.stderr)
                with open(a.out, "w", encoding="utf-8") as f:
                    for start, text in segs:
                        f.write(f"{mmss(start)} {text}\n")
                print(f"Transcript written to {a.out} ({len(segs)} segments, engine: {engine.__name__})")
                if gpath and not a.no_suggest:
                    write_suggestions(suggest_fixes(segs, groups, fixes), os.path.basename(a.out),
                                      a.out.replace(".transcript.txt", "") + ".glossary-suggestions.txt")
                return
    if source == a.audio:
        print("Neither ffmpeg nor faster-whisper is available. Fix with ONE of:\n"
              "  pip install faster-whisper      (in your venv; no ffmpeg needed)\n"
              "  brew install ffmpeg             (then also install an engine)\n"
              "  pip install imageio-ffmpeg      (ffmpeg inside the venv)", file=sys.stderr)
        sys.exit(2)
    print("No transcription engine available (tried faster-whisper, openai-whisper, whisper.cpp).\n"
          "Install one in your venv: pip install faster-whisper", file=sys.stderr)
    sys.exit(3)


if __name__ == "__main__":
    main()
