"""Makes statements and orders out of recorded ones: "The cat wants the" + "red bus." from two other whole sentences.

    python tools/voice-join.py --key-file free.key              make every sentence that can be made now, in both accents
    python tools/voice-join.py --key-file free.key --test DIR   try it on sentences that are recorded already, without
      [--every 8] [--accent us]                                 using their own recording; writes only into DIR

node tools/voice-lines.js --joins says which sentences these are; questions are never joined. For each one the tool takes
the opening and the last words that fit best in pitch, loudness and sound, and writes one normal mp3. A Gemini model that
does not know the sentence then writes down what it hears; if that is wrong, the next pair is tried. After three tries the
sentence goes to "whole" in tools/voice-joined.json, and voice-lines.js asks for a recording of it.
"""
import argparse, base64, importlib, itertools, json, pathlib, re, subprocess, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
sys.dont_write_bytecode = True
gemini = importlib.import_module('voices-gemini')
STATE = ROOT / 'tools' / 'voice-joined.json'
SR, HOP, WIN = 24000, 120, 600                     # 5 ms steps, 25 ms windows
PITCH = {'us': (150, 620), 'uk': (80, 480)}
EAR = 'gemini-3.5-flash-lite'
LIMIT = 1.0                                        # worst cost of a pair that may still be used


def load(accent, text):
    x, sr = sf.read(ROOT / 'voice' / accent / f'{gemini.slug(text)}.mp3', dtype='float32')
    assert sr == SR
    return x if x.ndim == 1 else x.mean(1)


def recorded(accent, text):
    return (ROOT / 'voice' / accent / f'{gemini.slug(text)}.mp3').exists()


def rms(x):
    return np.array([np.sqrt((x[i:i + 240] ** 2).mean()) for i in range(0, max(1, len(x) - 240), HOP)])


def ends(x):                                       # where the sound starts and stops
    r = rms(x); a = np.where(r > max(.004, r.max() * .02))[0]
    return max(0, a[0] * HOP - 240), min(len(x), a[-1] * HOP + 480)


def bank():
    mel, hz = lambda f: 2595 * np.log10(1 + f / 700), lambda m: 700 * (10 ** (m / 2595) - 1)
    e, f = hz(np.linspace(mel(80), mel(9000), 33)), np.fft.rfftfreq(1024, 1 / SR)
    return np.array([np.maximum(0, np.minimum((f - a) / (b - a), (c - f) / (c - b))) for a, b, c in zip(e, e[1:], e[2:])])


BANK, HANN = bank(), np.hanning(WIN)


def spectrum(x):
    f = np.array([x[i:i + WIN] * HANN for i in range(0, max(1, len(x) - WIN), HOP)])
    return np.log(BANK @ (np.abs(np.fft.rfft(f, 1024)) ** 2).T + 1e-5).T


def shape(x):                                      # what is said, independent of loudness
    s = spectrum(x); m = s.mean(1, keepdims=True)
    return np.hstack([s - m, (m - s.mean()) * .7])


def word_start(sentence, word, accent, breathy):
    """Sample in `sentence` where its last words begin, found by matching their own recording (at half to double speed).
    `breathy` words begin without voice (k, p, s, h ...): they begin where the voice of the word before stops."""
    s0, s1 = ends(sentence); w0, w1 = ends(word)
    a, b = shape(word[w0:w1]), shape(sentence[s0:s1]); n, m = len(a), len(b)
    c = np.full((n, m + 2), 1e9); c[:, 2:] = ((a[:, None] - b[None]) ** 2).mean(2)      # two extra columns: nothing before the start
    d, p = np.full((n, m + 2), 1e9), np.zeros((n, m + 2), int); d[0], p[0] = c[0], np.arange(m + 2)
    for i in range(1, n):
        ways = [(d[i - 1, 1:-1] + c[i, 2:], p[i - 1, 1:-1]), (d[i - 1, :-2] + (c[i, 1:-1] + c[i, 2:]) / 2 + .1, p[i - 1, :-2])]
        if i > 1: ways.append((d[i - 2, 1:-1] + c[i - 1, 2:] + c[i, 2:] + .1, p[i - 2, 1:-1]))
        q = np.argmin([w[0] for w in ways], 0); d[i, 2:] = np.choose(q, [w[0] for w in ways]); p[i, 2:] = np.choose(q, [w[1] for w in ways])
    j = m + 2 - 16 + int(np.argmin(d[-1, -16:]))
    k = s0 // HOP + p[-1, j] - 2; r = rms(sentence); lo, hi = max(0, k - 12), min(len(r), k + 7)
    if breathy:
        a = max(0, k - 50); v = pitches(sentence[a * HOP:(k + 40) * HOP], accent) > 0; t = np.flatnonzero(np.diff(np.r_[1, v, 1]))
        gaps = [(abs((x + y) / 2 + a + 4 - k), x + a + 4, y + a + 4) for x, y in zip(t[::2], t[1::2]) if y - x >= 4]      # parts without voice
        if gaps and min(gaps)[0] < 24: _, u, w = min(gaps); lo, hi = u - 1, u + max(2, int(.6 * (w - u)))
    return (lo + int(np.argmin(r[lo:hi]))) * HOP + 120


def pitches(x, accent):
    lo, hi = SR // PITCH[accent][1], SR // PITCH[accent][0]; out = []
    for i in range(0, max(1, len(x) - 960), HOP):
        g = x[i:i + 960] - x[i:i + 960].mean(); e = (g ** 2).sum()
        if e < 960 * 1e-4: out.append(0); continue
        ac = np.correlate(g, g, 'full')[959:]; ac = ac / (ac[0] + 1e-9) * (960 / (960 - np.arange(960)))
        top = ac[lo:hi].max(); near = [k for k in range(lo + 1, hi - 1) if ac[k] > .88 * top and ac[k] >= ac[k - 1] and ac[k] >= ac[k + 1]]
        out.append(SR / near[0] if top > .5 and near else 0)
    return np.array(out)


def edge(x, accent, last):                         # pitch, loudness and sound next to the cut
    p = pitches(x[-int(.32 * SR):] if last else x[:int(.32 * SR)], accent); v = p[p > 0]
    r = rms(x); return dict(pitch=float(np.median(v[-12:] if last else v[:12])) if len(v) > 3 else 0,
                            loud=float(np.sqrt((r[r > r.max() * .15] ** 2).mean())), quiet=float(np.sqrt((x[-240:] ** 2).mean() if last else (x[:240] ** 2).mean())) / (np.abs(x).max() + 1e-9),
                            sound=spectrum(np.pad(x[-900:] if last else x[:900], (0, 0))).mean(0))


class Cutter:
    def __init__(self, accent): self.accent, self.kept = accent, {}

    def pieces(self, text, end):                   # (opening, last words) of a recorded sentence
        if text not in self.kept:
            x = load(self.accent, text); word = next(t for t in (f'{end[0].upper()}{end[1:]}.', f'{end[0].upper()}{end[1:]}!') if recorded(self.accent, t))
            a, b = ends(x); k = word_start(x, load(self.accent, word), self.accent, end[0] in 'ckpqtsfh' and len(end) > 1); o, e = x[a:k], x[k:b]
            self.kept[text] = (o, e, edge(o, self.accent, True), edge(e, self.accent, False)) if len(o) > 2400 and len(e) > 2400 else None
        return self.kept[text]


def cost(o, e, step):
    """0 = no difference, about 1 = plain to hear. `step` is the usual change of pitch at this place."""
    pitch = abs(12 * np.log2(e['pitch'] / o['pitch']) - step) / 7 if o['pitch'] and e['pitch'] else .5
    return .55 * pitch + .35 * abs(np.log2(e['loud'] / o['loud'])) + .1 * np.abs(o['sound'] - e['sound']).mean() / 2


def join(o, e):
    """Butt joint in the silence before p, t, k, b, d, g; otherwise a short cross-fade with the waves in step."""
    quiet = max(edge_level(o[-240:], o), edge_level(e[:240], e)) < .03
    if quiet: a, b = fade(o, 48, 120), fade(e, 60, 0); x = np.concatenate([a, b])
    else:
        n = 360; best = max(range(0, 240), key=lambda k: float(np.dot(o[-n - k:len(o) - k], e[:n]) / (np.linalg.norm(o[-n - k:len(o) - k]) + 1e-6)))
        o = o[:len(o) - best]; w = np.linspace(0, 1, n); x = np.concatenate([fade(o[:-n], 48, 0), o[-n:] * (1 - w) + e[:n] * w, e[n:]])
    return np.concatenate([np.zeros(1900, 'float32'), fade(x, 0, 240), np.zeros(1900, 'float32')])


def edge_level(part, whole): return float(np.sqrt((part ** 2).mean()) / (np.abs(whole).max() + 1e-9))


def fade(x, a, b):
    x = x.copy()
    if a: x[:a] *= np.linspace(0, 1, a)
    if b: x[-b:] *= np.linspace(1, 0, b)
    return x


def alike(found, part):                            # the same words take about the same time: a very different piece was cut wrongly
    long = np.array([len(p[part]) for _, p in found]); return [f for f, n in zip(found, long) if abs(np.log(n / np.median(long))) < .3]


def pairs(cut, row, skip=()):
    """Up to three joined versions of a sentence, best first, each from other sentences."""
    accent, own = cut.accent, lambda t: gemini.slug(t).lower() not in skip and recorded(accent, t)
    opens = [(t, cut.pieces(t, e)) for t, e in row['opens'] if own(t)][:14]; tails = [(t, cut.pieces(t, row['end'])) for t in row['ends'] if own(t)][:14]
    opens, tails = alike([o for o in opens if o[1]], 0), alike([t for t in tails if t[1]], 1)
    steps = [12 * np.log2(p[3]['pitch'] / p[2]['pitch']) for _, p in opens if p[2]['pitch'] and p[3]['pitch']]; step = float(np.median(steps)) if steps else 0
    found = sorted(((cost(o[1][2], t[1][3], step), o, t) for o, t in itertools.product(opens, tails)), key=lambda x: x[0]); out = []
    for c, o, t in found:
        if c > LIMIT or len(out) == 3: break
        if any(o[0] == q[0] and (t[0] == q[1] or len(opens) > 2) or t[0] == q[1] and len(tails) > 2 for q in out): continue
        gain = np.clip(np.median([p[3]['loud'] / p[2]['loud'] for _, p in opens]) * o[1][2]['loud'] / t[1][3]['loud'], .6, 1.6)
        out.append((o[0], t[0], join(o[1][0], t[1][1] * gain)))
    return out


def plain(text):
    for n, w in enumerate('zero one two three four five six seven eight nine ten'.split()): text = re.sub(rf'\b{n}\b', w, text)
    return re.sub('[^a-z]', '', text.lower())


def hear(clips, key):
    """What a listener who does not know the sentence hears in each mp3."""
    out = []
    for i in range(0, len(clips), 6):
        some = clips[i:i + 6]; parts = [{'text': f'There are {len(some)} separate short audio clips. Write down exactly the words spoken in each clip, word for word, including cut-off or repeated words. Do not correct or guess from the other clips. Answer with a JSON array of {len(some)} strings in order.'}]
        for n, c in enumerate(some): parts += [{'text': f'Clip {n + 1}:'}, {'inlineData': {'mimeType': 'audio/mp3', 'data': base64.b64encode(c).decode()}}]
        body = {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': {'temperature': 0, 'responseMimeType': 'application/json', 'responseSchema': {'type': 'ARRAY', 'items': {'type': 'STRING'}}}}
        for wait in (5, 10, 20, 40, 0):
            try:
                r = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{EAR}:generateContent', json.dumps(body).encode(), {'Content-Type': 'application/json', 'x-goog-api-key': key})
                got = json.loads(json.loads(urllib.request.urlopen(r, timeout=60).read())['candidates'][0]['content']['parts'][0]['text'])
                if len(got) == len(some): break
            except (urllib.error.URLError, TimeoutError, KeyError, ValueError) as e: print('  listening again:', getattr(e, 'code', type(e).__name__), flush=True)
            time.sleep(wait)
        else: sys.exit('The listening service does not answer; nothing was written. Try again later.')
        out += got
    return out


def mp3(x): return gemini.encode_mp3((x * min(1, .97 / np.abs(x).max()) * 32767).astype(np.int16), SR)


def make(accent, rows, key, test):
    """{text: mp3 or None}. None: recorded pieces are there, but no version could be understood."""
    cut, todo, done = Cutter(accent), {}, {}
    for row in rows:
        if test and not recorded(accent, row['text']): continue
        got = pairs(cut, row, {gemini.slug(row['text']).lower()} if test else ())
        if got: todo[row['text']] = got
        elif not test and any(recorded(accent, t) for t, _ in row['opens']) and any(recorded(accent, t) for t in row['ends']): done[row['text']] = None
    for n in range(3):
        now = [(t, *todo[t][n]) for t in todo if t not in done and len(todo[t]) > n]; clips = [mp3(x) for *_, x in now]
        for (text, o, e, _), clip, heard in zip(now, clips, hear(clips, key)):
            ok = plain(heard) == plain(text); print(f'{accent} {n + 1} {"ok" if ok else "NO"} {text}   < {o} + {e}' + ('' if ok else f'   heard: {heard}'), flush=True)
            if ok: done[text] = clip
    return {**dict.fromkeys(todo), **done}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--key-file', required=True); ap.add_argument('--test'); ap.add_argument('--every', type=int, default=1); ap.add_argument('--accent', choices=['us', 'uk']); a = ap.parse_args()
    p = subprocess.run(['node', 'tools/voice-lines.js', '--joins-test' if a.test else '--joins'], capture_output=True, encoding='utf-8', cwd=ROOT)
    if p.returncode: sys.exit(p.stderr)
    rows, key = json.loads(p.stdout)[::a.every], pathlib.Path(a.key_file).read_text('utf-8').strip()
    if a.test:
        for accent in [a.accent] if a.accent else ['us', 'uk']:
            d = pathlib.Path(a.test) / accent; d.mkdir(parents=True, exist_ok=True)
            for text, clip in make(accent, rows, key, True).items():
                if clip: (d / f'{gemini.slug(text)}.mp3').write_bytes(clip)
                else: print(accent, 'record whole:', text)
        return
    with ThreadPoolExecutor(2) as pool: us, uk = pool.map(lambda accent: make(accent, rows, key, False), ['us', 'uk'])
    state = json.loads(STATE.read_text('utf-8')) if STATE.exists() else {'joined': [], 'whole': []}
    for text in us.keys() & uk.keys():             # both accents or none, so that both have the same sentences
        if us[text] and uk[text]:
            for accent, clip in ('us', us[text]), ('uk', uk[text]): gemini.write_mp3_atomic(ROOT / 'voice' / accent / f'{gemini.slug(text)}.mp3', clip)
        key = 'joined' if us[text] and uk[text] else 'whole'; state[key] = sorted({*state[key], text})
    STATE.write_text(json.dumps(state, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    print(f"joined {len(state['joined'])}, to record whole {len(state['whole'])}")


if __name__ == '__main__': main()
