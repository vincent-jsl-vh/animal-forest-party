#!/usr/bin/env python3
"""Bake all game voice lines into MP3s using Gemini TTS with batch silence-splitting.

Usage examples:
    python tools/voices-gemini.py --voice leda --out voice/us --model gemini-3.1-flash-tts-preview --key-file <path>
    python tools/voices-gemini.py --voice leda --out voice/us \\
        --free-key-file <free-key-path> --paid-key-file <paid-key-path>
    python tools/voices-gemini.py --voice puck --out voice/uk --model gemini-3.8-flash-lite-tts \\
        --models gemini-3.8-flash-lite-tts,gemini-3.1-flash-tts-preview,gemini-3.8-flash-tts,gemini-2.5-flash-preview-tts \\
        --batch-size 45 --free-key-file <free-key-path> --paid-key-file <paid-key-path>

Features:
- Exact slug(text) and TONES parity with tools/voices.py (and js/audio.js Voice.file).
- Automatic fallback extraction when tools/voice-lines.js fails due to concurrent external WIP files (theatre.js / play-*.js).
- Supports Gemini 3.8 TTS (speechMetadata.style + <long pause> + RIFF WAV unwrap),
  Gemini 3.1 TTS (inline style prompt + [long pause] + raw PCM), and Gemini 2.5 TTS.
- Duration-aware Viterbi DP silence splitter with strict post-split validation and automatic
  recursive bisection down to single lines on any ambiguity or split failure.
- Resumable incremental baking with atomic writes, lameenc 24kHz mono 48kbps MP3 encoding,
  smart HTTP 429 RPM backoff vs RPD model failover, and automatic free-key -> paid-key failover.
"""
from __future__ import annotations

import argparse
import base64
import collections
import fnmatch
import io
import json
import math
import os
import pathlib
import random
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
import wave

import lameenc
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent

# Exact TONES and CALLS rules from tools/voices.py (first matching row wins).
TONES = [
    ("sing", r"^Happy birthday(, dear| to you)"),
    (
        "soft",
        r"^(Good night|Sweet dreams|Sleep well|Sleep, sleep|Shh|I'm sleepy\. Let|See you soon|It's late|Let's say good night|Twinkle|Breathe|Don't be|It's okay"
        r"|Here is a big hug|I am here|What a cozy|It's dark|Oh! It's dark)",
    ),
    (
        "word",
        r"^(Say: |[A-Z][a-z -]*[!.]$|[A-Z]\. )|^[\w -]+! (It's (a|an|the)? ?[\w -]+\.|I can|This is|These are|I'm \w+\.|A \w+ balloon)|^(That's|Those are)",
    ),
    (
        "cheer",
        r"^(Yes!|Wow|Hooray|Yum|Bravo|Super|Well done|Great|I hear you|Go, |Look!|Choo|Up, up|What a (great|nice|pretty)|Thank you|I love you|The bridge is ready)|Good job!$|party!$|^Welcome",
    ),
    ("ask", r"\?$"),
    ("plain", r""),
]
CALLS = {
    "Pull!", "Pop!", "Wow!", "Super!", "Great job!", "Well done!", "Achoo!",
    "High five!", "All aboard!", "Down we go!", "All clean!", "Yummy cake!",
    "Yummy veggies!", "Help Duck!",
}

VOICE_MAP = {
    "leda": "Leda",
    "puck": "Puck",
    "us": "Leda",
    "uk": "Puck",
}

DEFAULT_POOL = [
    "gemini-3.8-flash-lite-tts",
    "gemini-3.1-flash-tts-preview",
    "gemini-3.8-flash-tts",
    "gemini-2.5-flash-preview-tts",
]

# Tailored style prompts per voice & tone (avoid words that trigger overzealous TTS safety filters).
STYLES = {
    "Leda": {
        "sing": "warm, sweet, joyful children's storybook narrator, singing a happy gentle birthday song",
        "soft": "gentle, soothing, cozy bedtime children's storybook voice, calm and comforting",
        "word": "bright, warm, cheerful children's storybook narrator, slow crystal-clear pronunciation for learning English words",
        "cheer": "bright, joyful, enthusiastic children's storybook narrator, warm celebratory energy",
        "ask": "warm, curious, playful children's storybook narrator, friendly rising question intonation",
        "plain": "warm, cheerful, bright children's storybook narrator, clear natural pacing",
    },
    "Puck": {
        "sing": "adorable, playful, cheerful cartoon bear friend, singing a happy birthday tune",
        "soft": "cozy, sleepy, gentle friendly cartoon bear voice, soft and comforting",
        "word": "playful, adorable, friendly cartoon bear voice, clear crisp pronunciation for learning English words",
        "cheer": "excited, playful, joyful cartoon bear friend, warm cheerful celebration",
        "ask": "curious, playful, adorable cartoon bear friend, friendly rising question intonation",
        "plain": "adorable, playful, friendly cartoon bear voice, clear warm natural pacing",
    },
}

WIN_RESERVED = (
    {"con", "prn", "aux", "nul"}
    | {f"com{i}" for i in range(1, 10)}
    | {f"lpt{i}" for i in range(1, 10)}
)


def tone_of(text: str) -> str:
    if text in CALLS:
        return "cheer"
    for name, pat in TONES:
        if re.search(pat, text):
            return name
    return "plain"


def slug(text: str) -> str:
    """Exact filename rule shared with tools/voices.py and js/audio.js Voice.file."""
    return re.sub(r"[^a-z0-9]+", "-", text.lower().replace("'", "")).strip("-") + (
        "!" if text.endswith("!") else ""
    )


def is_single_clause(text: str) -> bool:
    """True when the sentence has no strong internal sentence boundary (.!?;:)."""
    return not bool(re.search(r"[.!?;:]", text[:-1]))


def extract_theatre_linear_lines() -> list[str]:
    """Extract fixed literals + 1-variable (linear) spoken templates from Bear's Little Theatre
    (theatre.js, play-mix.js, play-boss.js, play-story.js) in memory without modifying tools/voice-lines.js.
    Excludes combinatorial 2-variable cross-products (which fall back cleanly to browser TTS).
    """
    theatre_files = ["theatre.js", "play-mix.js", "play-boss.js", "play-story.js"]
    if not all((ROOT / "js" / f).is_file() for f in theatre_files):
        return []
    node_code = r"""
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.cwd(), JS = path.join(ROOT, 'js');
const any = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : any),
  apply: () => any, construct: () => any, set: () => true
});
const box = vm.createContext({
  window: any, document: any, location: { protocol: 'http:' },
  navigator: { userAgent: '', platform: '' }, localStorage: any,
  console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
  addEventListener() {}, matchMedia: () => any, Image: any, Audio: any
});
const order = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .matchAll(/src="js\/([\w-]+\.js)"/g)].map(m => m[1]).filter(f => f !== 'main.js');
for (const f of order) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), box, { filename: f });
const G = vm.runInContext(`({
  ALL_WORDS, COLORS, NUMBERS, ACTIONS, VEHICLES, FEELINGS, CLOTHES,
  cap, withArticle, kindOf, OBEY, STORY_PLACES, HEROES, SURPRISES, TALE_ENDS
})`, box);
const source = f => fs.readFileSync(path.join(JS, f), 'utf8')
  .replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
const out = new Set();
const add = arr => arr.forEach(x => out.add(x));

// Fixed English literals in theatre.js & play-*.js
for (const f of ['theatre.js', 'play-mix.js', 'play-boss.js', 'play-story.js']) {
  for (const m of source(f).matchAll(/'((?:[^'\\\n]|\\.)+[.!?])'|"((?:[^"\\\n]|\\.)+[.!?])"/g)) {
    const t = (m[1] || m[2]).replace(/\\'/g, "'");
    if (/^[A-Z][a-zA-Z',.!? -]*$/.test(t)) out.add(t);
  }
}
// play-mix.js linear helper
add([...G.COLORS, ...G.NUMBERS].map(w => `That's ${w}.`));
// play-boss.js (100% coverage)
const bossWords = G.ALL_WORDS.filter(w => G.OBEY[G.kindOf(w)]);
add(G.ACTIONS.map(w => `Look! I can ${w}!`));
add(G.CLOTHES.map(w => `I like my ${w}!`));
add(G.FEELINGS.map(w => `I'm ${w}!`));
add(G.HEROES.map(w => `Hello, ${w}!`));
add(G.VEHICLES.map(w => `Go, ${w}, go!`));
add(bossWords.map(w => `${G.cap(w)}! Okay!`));
// play-story.js linear (1-variable) templates
const places = Object.values(G.STORY_PLACES);
const nonFeeling = [
  ...G.SURPRISES.animal.words,
  ...G.SURPRISES.vehicle.words,
  ...G.SURPRISES.treat.words,
  ...G.SURPRISES.toy.words,
  ...G.SURPRISES.sky.words,
];
add(G.HEROES.map(h => `Good night, ${h}!`));
add(G.HEROES.map(h => `The ${h}!`));
add(G.HEROES.map(h => `The ${h}.`));
add(G.HEROES.map(h => `Where does the ${h} go?`));
add(places.map(p => `To ${p}!`));
add(places.map(p => `${G.cap(p)}.`));
add(G.HEROES.flatMap(h => ['sad', 'scared'].map(w => `Oh no! The ${h} is ${w}.`)));
add(nonFeeling.map(w => G.kindOf(w) === 'sky' ? `${G.cap(w)}!` : `${G.cap(G.withArticle(w))}!`));
add(nonFeeling.map(w => G.kindOf(w) === 'sky' ? `${G.cap(w)}.` : `${G.cap(G.withArticle(w))}.`));
for (const act of ['dance', 'jump', 'run', 'eat']) {
  for (const h of G.HEROES) out.add(G.TALE_ENDS[act]({ hero: h, friend: '', both: `The ${h}` }));
}
console.log(JSON.stringify([...out].sort()));
"""
    proc = subprocess.run(["node", "-e", node_code], capture_output=True, encoding="utf-8", cwd=str(ROOT))
    if proc.returncode != 0:
        raise RuntimeError(f"Theatre linear extraction failed:\n{proc.stderr}")
    return json.loads(proc.stdout)


def load_voice_lines(
    lines_file: str | None = None,
    include_theatre_linear: bool = True,
) -> tuple[list[str], str]:
    """Load spoken game lines. Tries `node tools/voice-lines.js` first; if external WIP
    theatre/play-* scripts lack FILL mappings, runs the exact same extractor in memory
    excluding `theatre.js` and `play-*.js` (without modifying tools/voice-lines.js),
    and optionally merges the fixed + linear (1-variable) theatre lines.
    """
    if lines_file:
        data = json.loads(pathlib.Path(lines_file).read_text(encoding="utf-8"))
        if isinstance(data, dict):
            data = list(data.values())
        return data, f"file:{lines_file}"

    script = ROOT / "tools" / "voice-lines.js"
    proc = subprocess.run(
        ["node", str(script)],
        capture_output=True,
        encoding="utf-8",
        cwd=str(ROOT),
    )
    if proc.returncode == 0:
        return json.loads(proc.stdout), "node tools/voice-lines.js"

    stderr = (proc.stderr or "").strip()
    if "No row in FILL for:" in stderr and re.search(r"\b(theatre|play-[\w-]+)\.js:", stderr):
        # Fallback in memory: run voice-lines.js excluding external WIP theatre/play-* files.
        src = script.read_text(encoding="utf-8")
        patched = src.replace(
            ".filter(f => f !== 'main.js')",
            ".filter(f => f !== 'main.js' && !/^(theatre|play-[\\w-]+)\\.js$/.test(f))",
        )
        if patched == src:
            raise RuntimeError(f"tools/voice-lines.js failed and fallback patch did not match:\n{stderr}")
        # Execute via node with __dirname set to tools/ so relative paths match identically.
        wrapper = (
            f"const __filename = {json.dumps(str(script))};\n"
            f"const __dirname = {json.dumps(str(script.parent))};\n"
            + patched
        )
        proc2 = subprocess.run(
            ["node", "-e", wrapper],
            capture_output=True,
            encoding="utf-8",
            cwd=str(ROOT),
        )
        if proc2.returncode != 0:
            raise RuntimeError(f"Fallback voice-lines extraction failed:\n{proc2.stderr}")
        base_lines = json.loads(proc2.stdout)
        if include_theatre_linear:
            extra = extract_theatre_linear_lines()
            merged = sorted(set(base_lines) | set(extra))
            return (
                merged,
                "tools/voice-lines.js (base + theatre fixed/linear, excluding 2-var combos)",
            )
        return (
            base_lines,
            "tools/voice-lines.js (fallback excluding external WIP theatre/play-*.js)",
        )

    raise RuntimeError(f"node tools/voice-lines.js failed (exit {proc.returncode}):\n{stderr}")


def build_slug_manifest(lines: list[str]) -> tuple[dict[str, str], list[tuple[str, str, str]]]:
    """Map unique slug -> canonical text using exact tools/voices.py collision rules."""
    names: dict[str, str] = {}
    benign_dups: list[tuple[str, str, str]] = []
    for t in lines:
        s = slug(t)
        if not s or re.search(r'[<>:"/\\|?*]', s) or s.endswith(".") or s.endswith(" ") or s.lower() in WIN_RESERVED:
            raise ValueError(f"Windows-invalid slug {s!r} for line {t!r}")
        if s in names:
            if re.sub(r"\W", "", names[s].lower()) != re.sub(r"\W", "", t.lower()):
                raise ValueError(f"Slug collision for two different sentences: {t!r} / {names[s]!r} -> {s!r}")
            benign_dups.append((s, names[s], t))
        else:
            names[s] = t
    # Check case-insensitive Windows filesystem collisions.
    lower_seen: dict[str, str] = {}
    for s in names:
        lo = s.lower()
        if lo in lower_seen and lower_seen[lo] != s:
            raise ValueError(f"Case-insensitive slug collision: {lower_seen[lo]!r} vs {s!r}")
        lower_seen[lo] = s
    return names, benign_dups


def is_valid_mp3(path: pathlib.Path) -> bool:
    if not path.is_file():
        return False
    size = path.stat().st_size
    if size < 700:
        return False
    try:
        head = path.read_bytes()[:4]
    except OSError:
        return False
    if len(head) < 2:
        return False
    # Valid MP3 starts with ID3 tag or MPEG frame sync (0xFF followed by 0xE0 mask).
    return head[:3] == b"ID3" or (head[0] == 0xFF and (head[1] & 0xE0) == 0xE0)


def encode_mp3(pcm_s16: np.ndarray, sr: int = 24000, bitrate: int = 48) -> bytes:
    if pcm_s16.dtype != np.int16:
        pcm_s16 = np.clip(pcm_s16, -32768, 32767).astype(np.int16)
    enc = lameenc.Encoder()
    enc.set_bit_rate(bitrate)
    enc.set_in_sample_rate(sr)
    enc.set_channels(1)
    enc.set_quality(2)
    enc.silence()
    out = enc.encode(pcm_s16.tobytes())
    out += enc.flush()
    return bytes(out)


def extract_pcm(raw: bytes, mime: str = "") -> tuple[np.ndarray, int]:
    """Decode either RIFF WAV (Gemini 3.8 TTS) or raw 24kHz mono s16le PCM (Gemini 3.1/2.5 TTS)."""
    if raw[:4] == b"RIFF" or "wav" in mime.lower():
        with wave.open(io.BytesIO(raw), "rb") as wf:
            ch = wf.getnchannels()
            sw = wf.getsampwidth()
            sr = wf.getframerate()
            frames = wf.readframes(wf.getnframes())
        if sw != 2:
            raise ValueError(f"Unsupported WAV sample width: {sw}")
        arr = np.frombuffer(frames, dtype=np.int16)
        if ch > 1:
            arr = arr.reshape(-1, ch).mean(axis=1).astype(np.int16)
        return arr, sr
    # Raw PCM (audio/L16;codec=pcm;rate=24000 or audio/l16; rate=24000; channels=1)
    m = re.search(r"rate=(\d+)", mime)
    sr = int(m.group(1)) if m else 24000
    if len(raw) % 2 == 1:
        raw = raw[:-1]
    return np.frombuffer(raw, dtype=np.int16).copy(), sr


def expected_weight(text: str) -> float:
    alnum = re.sub(r"[^a-zA-Z0-9]", "", text)
    inner_major = len(re.findall(r"[.!?]", text[:-1]))
    soft_breaks = text.count(",") + text[:-1].count(":") + text[:-1].count(";")
    if len(alnum) == 1:
        eff_chars = 5.0 if alnum.lower() == "w" else 3.0
    else:
        eff_chars = float(len(alnum))
    return 0.32 + 0.068 * eff_chars + 0.42 * inner_major + 0.16 * soft_breaks


def apply_fade(samples: np.ndarray, sr: int, fade_ms: float = 8.0) -> np.ndarray:
    out = samples.astype(np.float32, copy=True)
    n_fade = min(int(sr * fade_ms / 1000.0), len(out) // 4)
    if n_fade > 1:
        ramp = np.linspace(0.0, 1.0, n_fade, dtype=np.float32)
        out[:n_fade] *= ramp
        out[-n_fade:] *= ramp[::-1]
    return np.clip(np.rint(out), -32768, 32767).astype(np.int16)


def viterbi_split(
    pcm_s16: np.ndarray,
    sr: int,
    lines: list[str],
    pad_pre_ms: int = 50,
    pad_post_ms: int = 90,
) -> tuple[list[tuple[np.ndarray, float]] | None, str]:
    """Split a batch waveform into exactly len(lines) validated PCM clips using duration-aware
    Viterbi DP over detected silence intervals. Returns (clips_with_durations, reason).
    """
    x = pcm_s16.astype(np.float32) / 32768.0
    n_samples = len(x)
    hop = sr // 100  # 10ms frames
    n_frames = n_samples // hop
    if n_frames < 12:
        return None, f"audio too short ({n_samples / sr:.2f}s)"

    rms = np.sqrt(np.mean(x[: n_frames * hop].reshape(n_frames, hop) ** 2, axis=1))
    floor = float(np.percentile(rms, 10))
    thr = max(0.006, min(0.015, floor * 5.0))
    active = np.where(rms >= thr)[0]
    if len(active) == 0:
        return None, "no active speech detected"

    speech_start = int(active[0])
    speech_end = int(active[-1]) + 1
    pre_f = pad_pre_ms // 10
    post_f = pad_post_ms // 10

    if len(lines) == 1:
        seg_dur = (speech_end - speech_start) * 0.01
        if seg_dur < 0.14 or seg_dur > 14.0:
            return None, f"single clip out-of-range duration {seg_dur:.2f}s"
        c0 = max(0, speech_start - pre_f) * hop
        c1 = min(n_samples, (speech_end + post_f) * hop)
        clip = apply_fade(pcm_s16[c0:c1], sr)
        peak = float(np.max(np.abs(x[c0:c1]))) if c1 > c0 else 0.0
        if peak < 0.04:
            return None, f"single clip too quiet (peak={peak:.4f})"
        return [(clip, (c1 - c0) / sr)], f"ok(single,{seg_dur:.2f}s)"

    # Detect all interior silent intervals >= 0.16s
    silent = rms < thr
    gaps: list[tuple[int, int, int, float]] = []
    in_s, start = False, 0
    for i in range(speech_start, speech_end):
        if silent[i] and not in_s:
            in_s, start = True, i
        elif not silent[i] and in_s:
            in_s = False
            w = (i - start) * 0.01
            if w >= 0.16:
                gaps.append((start, i, (start + i) // 2, w))

    N = len(lines)
    M = len(gaps)
    if M < N - 1:
        return None, f"too few silence gaps: {M} < {N - 1}"

    b_frame = [speech_start] + [g[2] for g in gaps] + [speech_end]
    weights = [expected_weight(t) for t in lines]
    total_w = sum(weights)

    top_gaps = sorted((g[3] for g in gaps), reverse=True)
    ref_gap = float(np.median(top_gaps[: N - 1]))
    est_inter_silence = sum(top_gaps[: N - 1])
    total_active_span = (speech_end - speech_start) * 0.01
    est_speech_total = max(0.28 * N, total_active_span - est_inter_silence)

    ratio_total = est_speech_total / total_w
    if not (0.38 <= ratio_total <= 2.35):
        return None, f"batch total speech {est_speech_total:.2f}s vs expected {total_w:.2f}s (ratio={ratio_total:.2f})"

    exp_durs = [w * ratio_total for w in weights]

    next_act = [speech_end] * (M + 2)
    prev_act = [speech_start] * (M + 2)
    for u in range(M + 2):
        idx = int(np.searchsorted(active, b_frame[u], side="left"))
        if idx < len(active):
            next_act[u] = int(active[idx])
        idx2 = int(np.searchsorted(active, b_frame[u], side="left")) - 1
        if idx2 >= 0:
            prev_act[u] = int(active[idx2])

    INF = 1e18
    dp = [[INF] * (M + 2) for _ in range(N + 1)]
    parent = [[-1] * (M + 2) for _ in range(N + 1)]
    dp[0][0] = 0.0

    for i in range(N):
        ed = exp_durs[i]
        single = is_single_clause(lines[i])
        u_min = i
        u_max = M - (N - 1 - i)
        for u in range(u_min, u_max + 1):
            base_cost = dp[i][u]
            if base_cost >= INF * 0.5:
                continue
            v_min = u + 1 if i < N - 1 else M + 1
            v_max = (M - (N - 2 - i)) if i < N - 1 else M + 1
            max_inner_gap = 0.0
            for v in range(v_min, v_max + 1):
                if v - 1 > u:
                    max_inner_gap = max(max_inner_gap, gaps[v - 2][3])
                s0 = next_act[u]
                s1 = prev_act[v] + 1
                if s1 <= s0:
                    continue
                sdur = (s1 - s0) * 0.01
                if sdur < 0.15:
                    continue
                if sdur > max(12.0, ed * 3.0):
                    break

                log_err = math.log(sdur / ed)
                cost = 4.0 * (log_err * log_err)

                if v <= M:
                    gw = gaps[v - 1][3]
                    cost += -2.2 * min(gw / max(ref_gap, 0.4), 1.35)
                    if gw < 0.30:
                        cost += 4.5 * (0.30 - gw) / 0.30

                if max_inner_gap > 0.0:
                    if single and max_inner_gap > 0.35:
                        cost += 6.5 * ((max_inner_gap - 0.35) / max(ref_gap, 0.4)) ** 2
                    elif max_inner_gap > 0.85 * ref_gap:
                        cost += 3.0 * ((max_inner_gap / max(ref_gap, 0.4)) - 0.85)

                tot = base_cost + cost
                if tot < dp[i + 1][v]:
                    dp[i + 1][v] = tot
                    parent[i + 1][v] = u

    if dp[N][M + 1] >= INF * 0.5:
        return None, "no feasible Viterbi partition"

    bounds = [M + 1]
    cur = M + 1
    for i in range(N, 0, -1):
        cur = parent[i][cur]
        bounds.append(cur)
    bounds.reverse()

    chosen_gaps = [gaps[b - 1][3] for b in bounds[1:-1]]
    min_chosen_gap = min(chosen_gaps) if chosen_gaps else 0.0
    has_multi = any(not is_single_clause(t) for t in lines)
    min_gap_floor = 0.45 if has_multi else 0.28
    if min_chosen_gap < min_gap_floor:
        return None, f"min chosen inter-line gap too short: {min_chosen_gap:.2f}s (< {min_gap_floor:.2f}s)"

    clips: list[tuple[np.ndarray, float]] = []
    abs_log_errs: list[float] = []
    seg_ratios: list[float] = []
    for i in range(N):
        u, v = bounds[i], bounds[i + 1]
        s0, s1 = next_act[u], prev_act[v] + 1
        sdur = (s1 - s0) * 0.01
        ed = exp_durs[i]
        text = lines[i]
        alnum_len = len(re.sub(r"[^a-zA-Z0-9]", "", text))
        cps = len(text) / max(sdur, 0.01)
        single = is_single_clause(text)

        if single:
            min_ratio = 0.33 if alnum_len <= 3 else 0.44
            max_ratio = 2.75 if alnum_len <= 3 else 2.15
        else:
            min_ratio = 0.60
            max_ratio = 1.55
        seg_ratio = sdur / ed
        if not (min_ratio <= seg_ratio <= max_ratio):
            return None, f"seg[{i}] {text!r} dur={sdur:.2f}s vs exp={ed:.2f}s (ratio={seg_ratio:.2f})"
        if sdur > 13.5:
            return None, f"seg[{i}] {text!r} bloated dur={sdur:.2f}s"
        if cps > 28.0:
            return None, f"seg[{i}] {text!r} impossibly fast cps={cps:.1f}"

        swallowed = [gaps[g_idx - 1][3] for g_idx in range(u + 1, v)]
        max_sw = max(swallowed) if swallowed else 0.0
        if single and max_sw > max(0.45, 0.68 * min_chosen_gap):
            return None, (
                f"seg[{i}] single-clause {text!r} swallowed gap {max_sw:.2f}s "
                f"(min_chosen={min_chosen_gap:.2f}s)"
            )
        if not single:
            if max_sw >= 0.78 * min_chosen_gap:
                return None, (
                    f"seg[{i}] multi-clause {text!r} interior gap {max_sw:.2f}s too close to "
                    f"min_chosen={min_chosen_gap:.2f}s (phase-slip risk)"
                )
            exp_breaks = len(re.findall(r"[.!?]", text[:-1])) + text[:-1].count(":")
            strong_inner = sum(1 for g in swallowed if g >= 0.25)
            if strong_inner > exp_breaks + 1:
                return None, (
                    f"seg[{i}] multi-clause {text!r} has {strong_inner} strong interior gaps "
                    f"(expected <= {exp_breaks + 1}, merge risk)"
                )

        # Safe padded crop clamped inside gap midpoints so adjacent lines never bleed.
        left_limit = 0 if u == 0 else b_frame[u]
        right_limit = n_frames if v == M + 1 else b_frame[v]
        c0_f = max(left_limit, s0 - pre_f)
        c1_f = min(right_limit, s1 + post_f)
        c0 = c0_f * hop
        c1 = min(n_samples, c1_f * hop)

        peak = float(np.max(np.abs(x[c0:c1]))) if c1 > c0 else 0.0
        if peak < 0.04:
            return None, f"seg[{i}] {text!r} too quiet (peak={peak:.4f})"

        seg_ratios.append(seg_ratio)
        abs_log_errs.append(abs(math.log(seg_ratio)))
        clips.append((apply_fade(pcm_s16[c0:c1], sr), (c1 - c0) / sr))

    # Homogeneous multi-clause batch spread check (catches symmetric clause phase-slips like Wow! X! Perfect!).
    if has_multi and N >= 4:
        med_w = float(np.median(weights))
        if all(0.75 * med_w <= w <= 1.25 * med_w for w in weights):
            med_r = float(np.median(seg_ratios))
            for i, sr_val in enumerate(seg_ratios):
                if sr_val < 0.68 * med_r or sr_val > 1.32 * med_r:
                    return None, (
                        f"seg[{i}] homogeneous multi-clause outlier {lines[i]!r} "
                        f"ratio={sr_val:.2f} vs med={med_r:.2f}"
                    )

    mean_err = sum(abs_log_errs) / len(abs_log_errs)
    if mean_err > (0.28 if has_multi else 0.42):
        return None, f"high mean duration mismatch ({mean_err:.2f})"

    return clips, f"ok(min_gap={min_chosen_gap:.2f}s,ref={ref_gap:.2f}s,err={mean_err:.2f})"


class QuotaExhaustedError(Exception):
    def __init__(self, model: str, retry_delay: str, detail: str):
        super().__init__(detail)
        self.model = model
        self.retry_delay = retry_delay
        self.detail = detail


class TransientRateLimitError(Exception):
    def __init__(self, model: str, retry_sec: float, detail: str):
        super().__init__(detail)
        self.model = model
        self.retry_sec = retry_sec
        self.detail = detail


class SafetyOrEmptyError(Exception):
    pass


class KeyAuthError(Exception):
    def __init__(self, code: int, detail: str):
        super().__init__(detail)
        self.code = code
        self.detail = detail


class KeySlot:
    def __init__(self, label: str, api_key: str, source: str):
        self.label = label
        self.api_key = api_key
        self.source = source


def redact_secrets(text: str, secrets: list[str]) -> str:
    out = text
    for sec in secrets:
        if sec:
            out = out.replace(sec, "[REDACTED]")
    return out


def parse_retry_seconds(val: str) -> float:
    if not val:
        return 0.0
    m = re.match(r"^\s*([0-9]+(?:\.[0-9]+)?)s\s*$", str(val))
    if m:
        return float(m.group(1))
    total = 0.0
    for num, unit in re.findall(r"([0-9]+(?:\.[0-9]+)?)([hms])", str(val)):
        v = float(num)
        total += v * (3600.0 if unit == "h" else 60.0 if unit == "m" else 1.0)
    return total


def classify_429(model: str, body_text: str) -> Exception:
    retry_str = ""
    retry_sec = 0.0
    is_daily = False
    summary = body_text[:300].replace("\n", " ")
    try:
        data = json.loads(body_text)
        err = data.get("error", {})
        msg = err.get("message", "")
        summary = msg.splitlines()[0] if msg else summary
        if re.search(r"per day|daily|GenerateRequestsPerDay|\blimit:\s*0\b", msg, re.I):
            is_daily = True
        for det in err.get("details", []):
            if "retryDelay" in det:
                retry_str = str(det["retryDelay"])
                retry_sec = parse_retry_seconds(retry_str)
            for v in det.get("violations", []):
                qid = str(v.get("quotaId", ""))
                qval = str(v.get("quotaValue", ""))
                desc = str(v.get("description", ""))
                if "PerDay" in qid or "per day" in desc.lower() or qval == "0":
                    is_daily = True
    except Exception:
        if re.search(r"per day|daily|PerDay|\blimit:\s*0\b", body_text, re.I):
            is_daily = True

    if is_daily or retry_sec > 300.0:
        return QuotaExhaustedError(model, retry_str or f"{retry_sec:.0f}s", summary)
    return TransientRateLimitError(model, retry_sec, summary)


def tts_text(line: str) -> str:
    """Normalize text for TTS synthesis only (never affects slug/filename).
    Rewrites leading `Say: <word>!` -> `Say, <word>!` so TTS models do not treat
    the colon prefix as a meta-instruction and drop the spoken word "Say".
    """
    return re.sub(r"^Say:\s+", "Say, ", line)


def build_payload(model: str, voice_name: str, lines: list[str], tone: str) -> dict:
    style = STYLES[voice_name][tone]
    ml = model.lower()
    spoken_lines = [tts_text(t) for t in lines]
    has_multi = any(not is_single_clause(t) for t in lines)
    if "3.8" in ml:
        sep = " <long pause> <long pause> " if has_multi else " <long pause> "
        text = sep.join(spoken_lines) if len(spoken_lines) > 1 else spoken_lines[0]
        contents = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": text,
                        "speechMetadata": {"style": style},
                    }
                ],
            }
        ]
    elif "3.1" in ml:
        if len(spoken_lines) == 1:
            text = (
                f"Speak in this style: {style}. "
                f"Read ONLY the exact line below:\n\n{spoken_lines[0]}"
            )
        else:
            text = (
                f"Speak in this style: {style}. "
                f"Keep every single line bright, crisp, and distinct. "
                f"Read ONLY the exact lines below:\n\n"
                + "\n[long pause]\n".join(spoken_lines)
            )
        contents = [{"parts": [{"text": text}]}]
    else:
        # Gemini 2.5 TTS family
        if len(spoken_lines) == 1:
            text = f"Read aloud in this style ({style}):\n\n{spoken_lines[0]}"
        else:
            text = (
                f"Read each line aloud in this style ({style}). "
                f"Leave a clear 2-second silent pause between separate lines:\n\n"
                + "\n\n\n".join(spoken_lines)
            )
        contents = [{"parts": [{"text": text}]}]

    return {
        "contents": contents,
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {
                        "voiceName": voice_name,
                    }
                }
            },
        },
    }


def call_tts_api(
    api_key: str,
    model: str,
    voice_name: str,
    lines: list[str],
    tone: str,
    timeout: int = 240,
    redact_list: list[str] | None = None,
) -> tuple[np.ndarray, int, dict]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = build_payload(model, voice_name, lines, tone)
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
        method="POST",
    )
    secrets = redact_list if redact_list is not None else [api_key]
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            res = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err_body = redact_secrets(e.read().decode("utf-8", errors="replace"), secrets)
        if e.code == 429:
            raise classify_429(model, err_body) from None
        if e.code in (401, 403) or (
            e.code == 400 and re.search(r"API_KEY_INVALID|API key not valid|API key expired", err_body, re.I)
        ):
            raise KeyAuthError(e.code, f"HTTP {e.code} on {model}: {err_body[:300]}") from None
        raise RuntimeError(f"HTTP {e.code} on {model}: {err_body[:350]}") from None
    except urllib.error.URLError as e:
        raise RuntimeError(f"Network error on {model}: {redact_secrets(str(e), secrets)}") from None

    cands = res.get("candidates") or []
    if not cands:
        raise SafetyOrEmptyError(f"Empty candidates from {model}: {res.get('promptFeedback')}")
    cand = cands[0]
    parts = cand.get("content", {}).get("parts") or []
    if not parts or "inlineData" not in parts[0]:
        raise SafetyOrEmptyError(f"No audio from {model} (finishReason={cand.get('finishReason')})")

    inline = parts[0]["inlineData"]
    mime = inline.get("mimeType", "")
    raw = base64.b64decode(inline["data"])
    pcm, sr = extract_pcm(raw, mime)
    return pcm, sr, res.get("usageMetadata", {})


class ModelPool:
    def __init__(self, models: list[str], min_delay: float, key_slots: list[KeySlot]):
        if not key_slots:
            raise ValueError("ModelPool requires at least one KeySlot")
        self.models = list(models)
        self.initial_models = list(models)
        self.min_delay = min_delay
        self.key_slots = list(key_slots)
        self.all_secrets = [k.api_key for k in self.key_slots]
        self.key_idx = 0
        self.exhausted: dict[str, str] = {}
        self.last_call: dict[str, float] = {}
        self.stats = {
            m: {"ok": 0, "rpm_429": 0, "rpd_429": 0, "err": 0, "audio_sec": 0.0}
            for m in models
        }
        self.key_stats = {
            k.label: {
                "source": k.source,
                "ok": 0,
                "rpm_429": 0,
                "rpd_429": 0,
                "err": 0,
                "audio_sec": 0.0,
                "status": "ACTIVE" if idx == 0 else "STANDBY",
            }
            for idx, k in enumerate(self.key_slots)
        }

    def current_key(self) -> KeySlot:
        return self.key_slots[self.key_idx]

    def active_models(self) -> list[str]:
        return [m for m in self.models if m not in self.exhausted]

    def _switch_next_key(self, reason: str, status_label: str) -> bool:
        cur = self.current_key()
        self.key_stats[cur.label]["status"] = status_label
        if self.key_idx + 1 >= len(self.key_slots):
            return False
        self.key_idx += 1
        nxt = self.current_key()
        self.models = list(self.initial_models)
        self.exhausted.clear()
        self.last_call.clear()
        self.key_stats[nxt.label]["status"] = "ACTIVE"
        print(
            f"  [KEY FAILOVER] key '{cur.label}' {reason} -> switching to key '{nxt.label}' "
            f"(resetting {len(self.models)} model(s))",
            flush=True,
        )
        return True

    def synthesize(
        self,
        voice_name: str,
        lines: list[str],
        tone: str,
    ) -> tuple[str, str, np.ndarray, int, float]:
        """Try active models in priority order with RPM backoff, RPD model failover,
        and automatic free-key -> paid-key failover when all models exhaust on the current key.
        Returns (key_label, model_used, pcm, sr, elapsed_sec).
        """
        while True:
            slot = self.current_key()
            active = self.active_models()
            if not active:
                if self._switch_next_key("exhausted daily RPD on all models", "EXHAUSTED(RPD)"):
                    continue
                labels = "/".join(k.label for k in self.key_slots)
                raise QuotaExhaustedError(
                    "ALL",
                    "",
                    f"All configured keys ({labels}) and TTS models hit daily RPD exhaustion",
                )
            model = active[0]
            rpm_attempt = 0
            net_attempt = 0
            while True:
                # Polite spacing per model
                prev = self.last_call.get(model, 0.0)
                gap = self.min_delay - (time.time() - prev)
                if gap > 0:
                    time.sleep(gap)
                t0 = time.time()
                self.last_call[model] = t0
                try:
                    pcm, sr, _usage = call_tts_api(
                        slot.api_key,
                        model,
                        voice_name,
                        lines,
                        tone,
                        redact_list=self.all_secrets,
                    )
                    dt = time.time() - t0
                    dur = len(pcm) / sr
                    self.stats[model]["ok"] += 1
                    self.stats[model]["audio_sec"] += dur
                    self.key_stats[slot.label]["ok"] += 1
                    self.key_stats[slot.label]["audio_sec"] += dur
                    return slot.label, model, pcm, sr, dt
                except QuotaExhaustedError as qe:
                    self.stats[model]["rpd_429"] += 1
                    self.key_stats[slot.label]["rpd_429"] += 1
                    self.exhausted[model] = qe.retry_delay or "daily"
                    print(
                        f"  [RPD EXHAUSTED] key={slot.label} {model} (retry={self.exhausted[model]}): {qe.detail}",
                        flush=True,
                    )
                    break  # immediately switch to next active model (or failover key if none left)
                except KeyAuthError as ke:
                    self.stats[model]["err"] += 1
                    self.key_stats[slot.label]["err"] += 1
                    print(f"  [KEY AUTH ERR] key={slot.label} {ke.detail}", flush=True)
                    if self._switch_next_key(f"failed auth (HTTP {ke.code})", f"AUTH_ERR({ke.code})"):
                        break
                    raise
                except TransientRateLimitError as te:
                    self.stats[model]["rpm_429"] += 1
                    self.key_stats[slot.label]["rpm_429"] += 1
                    rpm_attempt += 1
                    wait = max(te.retry_sec + 1.5, min(65.0, 8.0 * (1.7 ** (rpm_attempt - 1))))
                    wait += random.uniform(0.5, 2.0)
                    print(
                        f"  [RPM 429] key={slot.label} {model} attempt {rpm_attempt} -> sleeping {wait:.1f}s ({te.detail[:120]})",
                        flush=True,
                    )
                    if rpm_attempt >= 6:
                        # Rotate this model to back if another active model exists
                        if len(self.active_models()) > 1:
                            self.models.remove(model)
                            self.models.append(model)
                            break
                    time.sleep(wait)
                except SafetyOrEmptyError:
                    self.stats[model]["err"] += 1
                    self.key_stats[slot.label]["err"] += 1
                    raise
                except Exception as e:
                    self.stats[model]["err"] += 1
                    self.key_stats[slot.label]["err"] += 1
                    net_attempt += 1
                    if net_attempt >= 4:
                        raise
                    wait = min(40.0, 4.0 * (2 ** (net_attempt - 1))) + random.uniform(0.5, 1.5)
                    print(
                        f"  [RETRY] key={slot.label} {model} err={str(e)[:180]} -> sleeping {wait:.1f}s",
                        flush=True,
                    )
                    time.sleep(wait)


def clause_bucket(text: str) -> str:
    if is_single_clause(text):
        return "single"
    # 3+ clause sentences (e.g. "Wow! Bear! Perfect!", "Yes! Bear! Great job!") need smaller batches.
    if len(re.findall(r"[.!?]", text[:-1])) >= 2:
        return "multi3"
    return "multi"


def plan_batches(
    missing: list[tuple[str, str]],
    batch_size: int,
    max_chars: int,
) -> list[tuple[str, str, list[tuple[str, str]]]]:
    """Group missing (slug, text) pairs by (tone, single|multi|multi3) and pack into balanced batches."""
    buckets: dict[tuple[str, str], list[tuple[str, str]]] = collections.defaultdict(list)
    for s, t in missing:
        buckets[(tone_of(t), clause_bucket(t))].append((s, t))

    tone_order = ["word", "cheer", "plain", "ask", "soft", "sing"]
    # Merge tiny multi buckets (< 6 items) into same-tone single bucket only when single is small enough.
    for tone in tone_order:
        m_items = buckets.get((tone, "multi"), [])
        s_items = buckets.get((tone, "single"), [])
        if 0 < len(m_items) < 6 and 0 < len(s_items) <= 10:
            buckets[(tone, "single")] = s_items + m_items
            buckets[(tone, "multi")] = []

    batches: list[tuple[str, str, list[tuple[str, str]]]] = []
    for tone in tone_order:
        for clause in ("single", "multi", "multi3"):
            items = sorted(buckets.get((tone, clause), []), key=lambda kv: kv[1])
            if not items:
                continue
            if clause == "single":
                eff_max_n = batch_size
            elif clause == "multi":
                eff_max_n = min(batch_size, 12)
            else:
                eff_max_n = min(batch_size, 8)
            cur: list[tuple[str, str]] = []
            cur_chars = 0
            local_batches: list[list[tuple[str, str]]] = []
            for pair in items:
                c = len(pair[1])
                if cur and (len(cur) >= eff_max_n or cur_chars + c > max_chars):
                    local_batches.append(cur)
                    cur = []
                    cur_chars = 0
                cur.append(pair)
                cur_chars += c
            if cur:
                local_batches.append(cur)
            # Absorb tiny trailing batch only within safe bounds.
            max_absorb = 6 if clause == "single" else 2
            if (
                len(local_batches) >= 2
                and len(local_batches[-1]) <= max_absorb
                and sum(len(t) for _, t in local_batches[-2] + local_batches[-1]) <= max_chars + 180
            ):
                local_batches[-2].extend(local_batches.pop())
            for b in local_batches:
                batches.append((tone, clause, b))
    return batches


def write_mp3_atomic(path: pathlib.Path, mp3_bytes: bytes) -> None:
    tmp = path.with_suffix(".mp3.tmp")
    tmp.write_bytes(mp3_bytes)
    os.replace(tmp, path)


def _read_key_file(path_str: str, label: str) -> str:
    p = pathlib.Path(path_str)
    if not p.is_file():
        sys.exit(f"{label} key file not found: {path_str}")
    key = p.read_text(encoding="utf-8").strip()
    if not key:
        sys.exit(f"{label} key file is empty: {path_str}")
    return key


def resolve_key_slots(
    key_file: str | None,
    free_key_file: str | None,
    paid_key_file: str | None,
    require: bool = True,
) -> list[KeySlot]:
    """Resolve ordered API key chain:
    - Free-first failover mode when --free-key-file / --paid-key-file or
      GEMINI_FREE_API_KEY / GEMINI_PAID_API_KEY is configured: tries `free` first
      across all models, then automatically switches to `paid` when exhausted.
    - Single-key backward-compatible mode via --key-file or GEMINI_API_KEY.
    Explicit --*-key-file flags override their corresponding environment variables.
    """
    env_free = os.environ.get("GEMINI_FREE_API_KEY", "").strip()
    env_paid = os.environ.get("GEMINI_PAID_API_KEY", "").strip()
    env_single = os.environ.get("GEMINI_API_KEY", "").strip()

    dual_mode = bool(free_key_file or paid_key_file or env_free or env_paid)
    slots: list[KeySlot] = []

    if dual_mode:
        if free_key_file:
            slots.append(KeySlot("free", _read_key_file(free_key_file, "Free"), f"file:{free_key_file}"))
        elif env_free:
            slots.append(KeySlot("free", env_free, "env:GEMINI_FREE_API_KEY"))
        elif key_file:
            # Convenience: allow `--key-file <free> --paid-key-file <paid>`
            slots.append(KeySlot("free", _read_key_file(key_file, "Primary"), f"file:{key_file}"))
        elif env_single:
            slots.append(KeySlot("free", env_single, "env:GEMINI_API_KEY"))

        if paid_key_file:
            slots.append(KeySlot("paid", _read_key_file(paid_key_file, "Paid"), f"file:{paid_key_file}"))
        elif env_paid:
            slots.append(KeySlot("paid", env_paid, "env:GEMINI_PAID_API_KEY"))
    else:
        if key_file:
            slots.append(KeySlot("default", _read_key_file(key_file, "API"), f"file:{key_file}"))
        elif env_single:
            slots.append(KeySlot("default", env_single, "env:GEMINI_API_KEY"))

    # Deduplicate identical keys so exhaustion does not retry the same key twice.
    dedup: list[KeySlot] = []
    seen_keys: set[str] = set()
    for s in slots:
        if s.api_key in seen_keys:
            print(f"Warning: duplicate key ignored for slot '{s.label}' ({s.source})", flush=True)
            continue
        seen_keys.add(s.api_key)
        dedup.append(s)

    if not dedup and require:
        sys.exit(
            "No Gemini API key found. Set GEMINI_API_KEY (or GEMINI_FREE_API_KEY / GEMINI_PAID_API_KEY) "
            "or pass --key-file / --free-key-file / --paid-key-file."
        )
    return dedup


def describe_key_chain(slots: list[KeySlot]) -> str:
    if not slots:
        return "(none configured)"
    if len(slots) == 1:
        return f"{slots[0].label} ({slots[0].source})"
    return " -> ".join(f"{s.label} ({s.source})" for s in slots) + " [auto-failover]"


def main() -> int:
    ap = argparse.ArgumentParser(description="Bake Animal Forest Party English voice lines with Gemini TTS.")
    ap.add_argument("--voice", required=True, choices=["leda", "puck", "us", "uk"], help="Voice persona (leda=us, puck=uk)")
    ap.add_argument("--out", required=True, help="Output directory for MP3 files (e.g. voice/us or voice/uk)")
    ap.add_argument("--model", default="", help="Primary Gemini TTS model")
    ap.add_argument("--models", default="", help="Comma-separated fallback TTS model pool")
    ap.add_argument("--batch-size", type=int, default=45, help="Max sentences per API call (default: 45)")
    ap.add_argument("--max-chars", type=int, default=1100, help="Max characters per API call (default: 1100)")
    ap.add_argument("--key-file", default="", help="Path to single API key file (or primary key when paired with --paid-key-file)")
    ap.add_argument("--free-key-file", default="", help="Path to free-tier API key file, tried FIRST (env fallback: GEMINI_FREE_API_KEY)")
    ap.add_argument("--paid-key-file", default="", help="Path to paid fallback API key file, used after free key exhausts RPD (env fallback: GEMINI_PAID_API_KEY)")
    ap.add_argument("--lines-file", default="", help="Optional JSON file of sentences instead of node tools/voice-lines.js")
    ap.add_argument(
        "--include-theatre-linear",
        dest="include_theatre_linear",
        action="store_true",
        default=True,
        help="Include fixed + 1-variable theatre lines when falling back from WIP voice-lines.js (default: enabled)",
    )
    ap.add_argument(
        "--no-theatre-linear",
        dest="include_theatre_linear",
        action="store_false",
        help="Exclude theatre fixed + 1-variable lines (base 1,652 only)",
    )
    ap.add_argument("--export-manifest", default="", help="Optional path to dump sorted {slug: text} JSON manifest")
    ap.add_argument("--tone", default="", help="Optional filter to a single tone bucket")
    ap.add_argument("--pattern", default="", help="Optional glob pattern filter on sentence text")
    ap.add_argument("--limit", type=int, default=0, help="Optional cap on how many missing sentences to bake")
    ap.add_argument("--min-delay", type=float, default=2.0, help="Minimum seconds between calls on same model (default: 2.0)")
    ap.add_argument("--overwrite", action="store_true", help="Re-bake even when valid MP3 already exists")
    ap.add_argument("--save-raw-dir", default="", help="Optional directory to save raw batch WAVs for inspection")
    ap.add_argument("--dry-run-plan", action="store_true", help="Show batch plan and exit without calling API")
    args = ap.parse_args()

    voice_name = VOICE_MAP[args.voice.lower()]
    out_dir = pathlib.Path(args.out)
    if not out_dir.is_absolute():
        out_dir = ROOT / out_dir

    # Build deduplicated model pool
    pool_list: list[str] = []
    if args.model:
        pool_list.append(args.model.strip())
    if args.models:
        for m in args.models.split(","):
            m = m.strip()
            if m and m not in pool_list:
                pool_list.append(m)
    if not pool_list:
        pool_list = list(DEFAULT_POOL)

    lines, source_desc = load_voice_lines(
        args.lines_file or None,
        include_theatre_linear=args.include_theatre_linear,
    )
    names, benign_dups = build_slug_manifest(lines)
    total_unique = len(names)

    if args.export_manifest:
        mpath = pathlib.Path(args.export_manifest)
        mpath.parent.mkdir(parents=True, exist_ok=True)
        mpath.write_text(
            json.dumps(dict(sorted(names.items())), indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        print(f"Exported manifest ({total_unique} unique slugs) -> {mpath}")

    # Filter targets
    targets = list(names.items())
    if args.tone:
        targets = [(s, t) for s, t in targets if tone_of(t) == args.tone]
    if args.pattern:
        targets = [(s, t) for s, t in targets if fnmatch.fnmatchcase(t, args.pattern)]

    out_dir.mkdir(parents=True, exist_ok=True)
    already_valid = 0
    missing: list[tuple[str, str]] = []
    for s, t in targets:
        mp3_path = out_dir / f"{s}.mp3"
        if not args.overwrite and is_valid_mp3(mp3_path):
            already_valid += 1
        else:
            missing.append((s, t))

    if args.limit > 0:
        missing = missing[: args.limit]

    batches = plan_batches(missing, args.batch_size, args.max_chars)

    key_slots = resolve_key_slots(
        args.key_file or None,
        args.free_key_file or None,
        args.paid_key_file or None,
        require=not args.dry_run_plan and bool(missing),
    )

    print(f"Source: {source_desc}")
    print(
        f"Manifest: {len(lines)} raw lines -> {total_unique} unique slugs "
        f"({len(benign_dups)} benign punctuation duplicate(s): {[d[0] for d in benign_dups]})"
    )
    print(
        f"Voice: {voice_name} -> {out_dir} | Models: {', '.join(pool_list)} | "
        f"batch_size={args.batch_size}, max_chars={args.max_chars}"
    )
    print(f"Keys: {describe_key_chain(key_slots)}")
    print(
        f"Status: {already_valid} already valid, {len(missing)} to bake across {len(batches)} planned batches"
    )

    if args.dry_run_plan:
        for idx, (tone, clause, items) in enumerate(batches, 1):
            chars = sum(len(t) for _, t in items)
            print(f"  [{idx:3d}] tone={tone:5s} clause={clause:6s} n={len(items):2d} chars={chars:4d} sample={items[0][1]!r}")
        return 0

    if not missing:
        print("All targeted MP3s already exist and are valid. Nothing to do!")
        return 0

    raw_dir = pathlib.Path(args.save_raw_dir) if args.save_raw_dir else None
    if raw_dir:
        raw_dir.mkdir(parents=True, exist_ok=True)

    pool = ModelPool(pool_list, min_delay=args.min_delay, key_slots=key_slots)
    saved_count = 0
    bisect_count = 0
    single_fallback_count = 0
    failed_items: list[tuple[str, str, str]] = []
    durations: list[float] = []
    batch_seq = 0
    quota_blocked = False
    auth_blocked = False
    t_start_all = time.time()

    def process_chunk(tone: str, clause: str, items: list[tuple[str, str]], depth: int = 0) -> None:
        nonlocal saved_count, bisect_count, single_fallback_count, batch_seq, quota_blocked, auth_blocked
        if quota_blocked or auth_blocked:
            return
        batch_seq += 1
        seq_id = batch_seq
        texts = [t for _, t in items]
        indent = "  " * depth

        try:
            key_used, model_used, pcm, sr, dt = pool.synthesize(voice_name, texts, tone)
        except QuotaExhaustedError:
            quota_blocked = True
            return
        except KeyAuthError as ke:
            auth_blocked = True
            print(f"{indent}[FATAL AUTH] {ke.detail}", flush=True)
            return
        except SafetyOrEmptyError as se:
            if len(items) > 1:
                bisect_count += 1
                mid = len(items) // 2
                print(
                    f"{indent}[BISECT safety/empty] #{seq_id} n={len(items)} ({se}) -> {mid} + {len(items) - mid}",
                    flush=True,
                )
                process_chunk(tone, clause, items[:mid], depth + 1)
                process_chunk(tone, clause, items[mid:], depth + 1)
                return
            failed_items.append((items[0][0], items[0][1], str(se)))
            print(f"{indent}[FAIL single] {items[0][1]!r}: {se}", flush=True)
            return
        except Exception as e:
            if len(items) > 1:
                bisect_count += 1
                mid = len(items) // 2
                print(
                    f"{indent}[BISECT err] #{seq_id} n={len(items)} ({str(e)[:120]}) -> {mid} + {len(items) - mid}",
                    flush=True,
                )
                process_chunk(tone, clause, items[:mid], depth + 1)
                process_chunk(tone, clause, items[mid:], depth + 1)
                return
            failed_items.append((items[0][0], items[0][1], str(e)))
            print(f"{indent}[FAIL single] {items[0][1]!r}: {e}", flush=True)
            return

        if raw_dir:
            wpath = raw_dir / f"b{seq_id:04d}_{tone}_{clause}_n{len(items)}_{model_used}.wav"
            with wave.open(str(wpath), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(sr)
                wf.writeframes(pcm.tobytes())

        clips, reason = viterbi_split(pcm, sr, texts)
        if clips is None:
            if len(items) > 1:
                bisect_count += 1
                mid = len(items) // 2
                print(
                    f"{indent}[BISECT split] #{seq_id} model={model_used} n={len(items)} "
                    f"({reason}) -> {mid} + {len(items) - mid}",
                    flush=True,
                )
                process_chunk(tone, clause, items[:mid], depth + 1)
                process_chunk(tone, clause, items[mid:], depth + 1)
                return
            failed_items.append((items[0][0], items[0][1], f"split rejected: {reason}"))
            print(f"{indent}[FAIL single split] {items[0][1]!r}: {reason}", flush=True)
            return

        if depth > 0 and len(items) == 1:
            single_fallback_count += 1

        # Encode and write atomically
        for (s, t), (clip_pcm, clip_dur) in zip(items, clips):
            mp3_bytes = encode_mp3(clip_pcm, sr=sr, bitrate=48)
            if len(mp3_bytes) < 700:
                failed_items.append((s, t, f"encoded mp3 too small ({len(mp3_bytes)} bytes)"))
                continue
            write_mp3_atomic(out_dir / f"{s}.mp3", mp3_bytes)
            saved_count += 1
            durations.append(clip_dur)

        total_done = already_valid + saved_count
        pct = 100.0 * total_done / max(1, len(targets))
        print(
            f"{indent}[OK] #{seq_id} [{key_used}] {model_used} tone={tone}/{clause} n={len(items)} "
            f"{reason} api={dt:.1f}s | saved={total_done}/{len(targets)} ({pct:.1f}%)",
            flush=True,
        )

    for b_idx, (tone, clause, items) in enumerate(batches, 1):
        if quota_blocked or auth_blocked:
            break
        process_chunk(tone, clause, items, depth=0)

    # Final summary report
    elapsed = time.time() - t_start_all
    total_valid_now = sum(1 for s, _ in targets if is_valid_mp3(out_dir / f"{s}.mp3"))
    remaining = len(targets) - total_valid_now
    total_bytes = sum(
        (out_dir / f"{s}.mp3").stat().st_size
        for s, _ in targets
        if (out_dir / f"{s}.mp3").is_file()
    )

    print("\n================ GEMINI TTS SUMMARY ================")
    print(f"Voice:            {voice_name} -> {out_dir}")
    print(f"Coverage:         {total_valid_now}/{len(targets)} valid MP3s ({remaining} remaining)")
    print(f"Baked this run:   {saved_count} (bisects={bisect_count}, single_fallbacks={single_fallback_count}, failed={len(failed_items)})")
    print(f"Total MP3 size:   {total_bytes / (1024 * 1024):.2f} MB")
    if durations:
        print(
            f"Clip durations:   min={min(durations):.2f}s  median={float(np.median(durations)):.2f}s  max={max(durations):.2f}s"
        )
    print(f"Elapsed:          {elapsed:.1f}s")
    print("Per-key stats:")
    for label, st in pool.key_stats.items():
        print(
            f"  - {label:10s}: ok={st['ok']:3d} rpm429={st['rpm_429']:2d} rpd429={st['rpd_429']:2d} "
            f"err={st['err']:2d} audio={st['audio_sec']:6.1f}s {st['status']} ({st['source']})"
        )
    print("Per-model stats:")
    for m, st in pool.stats.items():
        ex = f" EXHAUSTED(retry={pool.exhausted[m]})" if m in pool.exhausted else " ACTIVE"
        print(
            f"  - {m:30s}: ok={st['ok']:3d} rpm429={st['rpm_429']:2d} rpd429={st['rpd_429']:2d} "
            f"err={st['err']:2d} audio={st['audio_sec']:6.1f}s{ex}"
        )
    if failed_items:
        print("Failed items:")
        for s, t, err in failed_items[:20]:
            print(f"  - {s}: {t!r} -> {err}")
    print("====================================================")

    if auth_blocked:
        print("EXIT 3: Stopped early because all configured API keys failed authentication/permission.", flush=True)
        return 3
    if quota_blocked and remaining > 0:
        print("EXIT 2: Stopped early because all configured keys and models hit daily RPD exhaustion.", flush=True)
        return 2
    target_planned = len(missing)
    if failed_items or (args.limit > 0 and saved_count < target_planned) or (args.limit <= 0 and remaining > 0):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
