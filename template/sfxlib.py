# ===== sfxlib.py：合成音效 + 混音（BGM 只调增益，不剪不闪避；结尾 1.1s 余弦淡出；前瞻限幅；响度报告） =====
# 用法（在本集 sfx.py 里）：
#   from sfxlib import *;  setup(dur=55.2, bar0=..., barLen=...)
#   whoosh(...); add(bell(784), t, .04) ...
#   mix_out('bgm.wav', 'mix.wav')
import numpy as np, soundfile as sf, subprocess, re, json, sys
SR = 48000; DUR = 55.2; N = int(SR * DUR); L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(3)
BAR0, BARLEN = 0.0, 2.0
def setup(dur, bar0=0.0, barLen=2.0, seed=3):
    global DUR, N, L, R, rng, BAR0, BARLEN
    DUR = dur; N = int(SR * dur); L = np.zeros(N); R = np.zeros(N); rng = np.random.default_rng(seed); BAR0, BARLEN = bar0, barLen
def Bm(m): return BAR0 + BARLEN * m
def cfg_from_js(path='web/ep_config.js'):
    """读 ep_config.js，保证画面和音效用同一份时间网格。"""
    s = open(path, encoding='utf-8').read(); g = lambda k, d=None: float(re.search(rf'\b{k}\s*:\s*([\d.]+)', s).group(1)) if re.search(rf'\b{k}\s*:\s*([\d.]+)', s) else d
    setup(g('dur', 55.2), g('bar0', 0), g('barLen', 2)); return dict(dur=DUR, bar0=BAR0, barLen=BARLEN, drop=g('drop'))
def add(sig, t, g=1.0, pan=0.0):
    i = int(t * SR); n = min(len(sig), N - i)
    if n <= 0 or i < 0: return
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4); L[i:i + n] += sig[:n] * g * l * 1.414; R[i:i + n] += sig[:n] * g * r * 1.414
def bell(f0, dur=2.5, parts=((1, 1), (2.76, .4), (5.4, .2), (8.9, .08))):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m, a in parts: s += a * np.sin(2 * np.pi * f0 * m * t) * np.exp(-t * (1.2 + m * .8))
    return s * np.minimum(1, t / 0.003)
def chime(t0, f, g=.05, pan=0): add(bell(f, 1.8, ((1, 1), (2.01, .22), (3, .06))), t0, g, pan)
def thump(f=55, dur=.8, dec=5):
    n = int(dur * SR); t = np.arange(n) / SR; fr = f * (1 + 1.5 * np.exp(-t * 30)); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * dec) * np.minimum(1, t / 0.004)
def noise(dur, lo, hi):
    n = int(dur * SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); X[(f < lo) | (f > hi)] = 0; y = np.fft.irfft(X, n); return y / (np.abs(y).max() + 1e-9)
def sweep(dur, f0, f1, q=.35):
    n = int(dur * SR); x = rng.standard_normal(n + 4096); out = np.zeros(n); blk = 1024
    for i in range(0, n, blk):
        u = i / n; fc = f0 * (f1 / f0) ** u; seg = x[i:i + blk * 2]; X = np.fft.rfft(seg); f = np.fft.rfftfreq(len(seg), 1 / SR)
        X *= np.exp(-((np.log(f + 1) - np.log(fc)) ** 2) / (2 * q * q)); y = np.fft.irfft(X, len(seg)); m = min(blk, n - i); out[i:i + m] += y[:m]
    return out / (np.abs(out).max() + 1e-9)
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def pop(f0=620, f1=980, dur=.12): n = int(dur * SR); t = np.arange(n) / SR; fr = f0 + (f1 - f0) * np.minimum(1, t / .05); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 30) * np.minimum(1, t / .002)
def tick(f=2600, dur=.05): n = int(dur * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * f * t) * .6 + rng.standard_normal(n) * .4) * np.exp(-t * 90)
def whoosh(t0, dur, f0, f1, g, pan=0): w = sweep(dur, f0, f1); add(w * np.hanning(len(w)), t0, g, pan)
def riser(t0, t1, f0=150, f1=3800, g=.06): w = sweep(t1 - t0, f0, f1); add(w * np.linspace(0, 1, len(w)) ** 2, t0, g)
def paper(t0, g=.05, pan=0): n = int(.18 * SR); add(noise(.18, 1500, 8000) * env(n, .005, .05), t0, g, pan); add(tick(2200, .02), t0 + .1, g * .5, pan)
def glass(t0, g=1.0, big=True):
    add(noise(.09, 2500, 12000) * env(int(.09 * SR), .001, .025), t0, .5 * g); add(thump(48 if big else 60, .9, 4), t0, .45 * g)
    for k in range(40 if big else 22):
        tt = t0 + .02 + (rng.random() ** 1.6) * (1.0 if big else .7); add(tick(2500 + rng.random() * 6000, .03), tt, (.05 + .08 * rng.random()) * g, rng.random() * 1.6 - .8)
    add(noise(1.2, 3000, 9000) * env(int(1.2 * SR), .01, .35), t0, .05 * g)
def tinkle(t0, n=10, g=1.0, spread=.9, up=False):
    for k in range(n): add(bell(1800 + rng.random() * 3500, .5, ((1, 1), (2.7, .3), (5.1, .1))), t0 + rng.random() * spread, (.025 + .03 * rng.random()) * g, rng.random() * 1.4 - .7)
    w = sweep(spread + .3, 4000 if not up else 600, 600 if not up else 4000); add(w * np.hanning(len(w)), t0, .04 * g)
def shimmer(t0, dur, g=1.0, rise=True):
    notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093]
    if not rise: notes = notes[::-1]
    for i, f in enumerate(notes): add(bell(f, 1.6, ((1, 1), (2, .25))), t0 + i * dur / len(notes), .035 * g, (i / len(notes)) * 1.2 - .6)
    n = int(dur * SR); t = np.arange(n) / SR; pad = sum(np.sin(2 * np.pi * f * t) for f in (392, 523.25, 659.25)) * np.sin(np.pi * t / dur) ** 2 / 3; add(pad, t0, .05 * g)
def shutter(t0): add(tick(1800, .04), t0, .25); add(tick(1200, .05), t0 + .06, .2); add(noise(.12, 800, 6000) * env(int(.12 * SR), .002, .03), t0, .12); add(thump(90, .25, 14), t0, .12)
def stamp(t0, g=1.0): add(thump(70, .4, 10), t0, .55 * g); add(noise(.08, 300, 3000) * env(int(.08 * SR), .001, .02), t0, .25 * g)
def ding(t0): add(bell(1568, 1.2, ((1, 1), (2, .15))), t0, .07); add(bell(1175, 1.2, ((1, 1), (2, .15))), t0 + .12, .07)
def heart(t0, g=1.0): add(thump(45, .35, 10), t0, .5 * g); add(thump(42, .35, 12), t0 + .2, .35 * g)
def drop_hit(t0, g=1.0): add(thump(46, 1.4, 3), t0, .55 * g); add(noise(.25, 1500, 12000) * env(int(.25 * SR), .001, .08), t0, .12 * g); shimmer(t0 + .05, 1.8, .35 * g)
def tline(a, b, n, f0=1800, f1=3000, g=.03):
    """计数/读数一路往上：n 个越来越高的 tick 均匀铺在 [a, b]"""
    for k in range(n): add(tick(f0 + (f1 - f0) * k / max(1, n - 1), .025), a + (b - a) * k / max(1, n), g)

def loudness(path):
    o = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', o); P = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', o)
    return (float(I[-1]) if I else None), (float(P[-1]) if P else None)

def mix_out(bgm='bgm.wav', out='mix.wav', bgm_gain=1.06, sfx_gain=1.1, fade=1.1, ceil=.89, start=0.0):
    """BGM 从歌曲开头（start=0）起；只调增益——不剪拼、不 ducking（Suoul 规则）。"""
    import librosa
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    sfx = np.stack([L, R], 1) * .8
    y, _ = librosa.load(bgm, sr=SR, mono=False, offset=start); y = y.T if y.ndim == 2 else np.stack([y, y], 1)
    if y.shape[0] < N: print(f'!! BGM 比成片短 {(N - y.shape[0]) / SR:.2f}s，尾部补静音（检查 dur）'); y = np.pad(y, ((0, N - y.shape[0]), (0, 0)))
    y = y[:N]; t = np.arange(N) / SR; FA = DUR - fade; x = np.clip((t - FA) / max(fade, 1e-3), 0, 1); fo = (np.cos(x * np.pi) * .5 + .5)
    mix = (y * bgm_gain + sfx * sfx_gain) * fo[:, None]
    a = np.abs(mix).max(1); la = int(.005 * SR); pk = maximum_filter1d(a, size=2 * la + 1); gt = np.minimum(1, ceil / np.maximum(pk, 1e-9)); rel = np.exp(-1 / (.08 * SR)); gs = np.empty_like(gt); cur = 1.0
    for i in range(len(gt)):
        cur = gt[i] if gt[i] < cur else cur * rel + (1 - rel) * gt[i]; gs[i] = cur
    gs = uniform_filter1d(gs, size=la); mix = mix * gs[:, None]
    sf.write(out, mix, SR, subtype='PCM_24')
    I, P = loudness(out); print(f'限幅占比 {100 * np.mean(gs < .999):.2f}%  最小增益 {gs.min():.2f}  响度 {I} LUFS  峰值 {P} dBFS  （目标约 -13.5 LUFS；偏差 >1.5 就调 bgm_gain/sfx_gain）')
    return I
