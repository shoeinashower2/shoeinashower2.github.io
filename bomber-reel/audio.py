#!/usr/bin/env python3
"""Synthesises the whole soundtrack. usage: audio.py out.wav [vo.mp3 cues.json]
cues.json: [[src_start, src_end, video_time], ...] cuts the single voice take into lines and places each one."""
import sys, json, wave, subprocess
import numpy as np

SR, DUR = 48000, 51.0
N = int(SR * DUR)
rng = np.random.default_rng(1)
CUTS = [4, 10, 16, 20, 25, 32, 36, 41, 44, 47]
RELEASE = [16.35 + i * .29 for i in range(11)]
DROP, ENGINE = 20.3, 23.35
PLANT, EXCHANGE, TOPPLE = [37.1, 37.8, 38.5, 39.2, 39.9], [41.45, 41.95, 42.45], 42.65
STRIKES = [44.35 + i * .23 for i in range(8)]

t = np.arange(N) / SR
bed = np.zeros((2, N))

def env(points):
    x, y = zip(*points); return np.interp(t, x, y)

def band(n, lo=0, hi=20000, tilt=0.0):
    """shaped noise: brick-ish band with soft edges, optional 1/f^tilt"""
    f = np.fft.rfftfreq(n, 1 / SR); S = np.fft.rfft(rng.standard_normal(n))
    g = 1 / (1 + (f / max(hi, 1)) ** 4)
    if lo > 0: g *= (f / lo) ** 4 / (1 + (f / lo) ** 4)
    if tilt: g *= (np.maximum(f, 20) / 100) ** -tilt
    x = np.fft.irfft(S * g, n); return x / (np.abs(x).max() + 1e-9)

def put(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N: return
    s = sig[:N - i] * gain
    bed[0, i:i + len(s)] += s * min(1, 1 - pan); bed[1, i:i + len(s)] += s * min(1, 1 + pan)

def tt(d): return np.arange(int(d * SR)) / SR
def fade(x, a=.005, r=.02):
    n = len(x); k = np.ones(n); na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    k[:na] = np.linspace(0, 1, na); k[-nr:] *= np.linspace(1, 0, nr); return x * k

# drone: detuned low partials, swelling toward the strikes
level = env([(0, 0), (1.2, .5), (16, .62), (25, .7), (32, .85), (36.8, 1), (37.4, .45), (44, .55), (47, .7), (50, .5), (51, 0)])
for ch, det in ((0, 0.0), (1, .17)):
    d = sum(a * np.sin(2 * np.pi * (f + det) * t + p + .5 * np.sin(2 * np.pi * .07 * t + p)) for f, a, p in
            ((41.2, 1, 0), (55.0, .55, 2), (61.7, .3, 1), (82.4, .32, 4), (123.5, .12, 3), (164.8, .06, 5)))
    bed[ch] += d * level * .075
    bed[ch] += band(N, 60, 260, .5) * level * .035

# steady pulse, building until the first hit
beat, at = 60 / 80, .4
while at < 36.7:
    k = at / 36.7; x = tt(.45)
    thump = np.sin(2 * np.pi * (46 * x + 30 * (1 - np.exp(-x * 30)) / 30)) * np.exp(-x * 11)
    click = band(len(x), 200, 900) * np.exp(-x * 60)
    put(fade(thump + click * .25), at, .12 + .3 * k ** 1.6)
    if at > 25: put(fade(thump), at + beat / 2, .06 + .14 * (at - 25) / 12)
    at += beat
for at in (44.35, 45.1, 45.85, 46.6, 47.35, 48.1):
    x = tt(.6); put(fade(np.sin(2 * np.pi * 45 * x) * np.exp(-x * 8)), at, .14)

# jet rumble for the bombers, thinner jet for the missiles
heavy = env([(0, .2), (.8, 1), (3.9, 1), (4.2, .25), (9.9, .25), (10.1, .8), (19.9, .9), (20.1, .6), (23, .25), (25, .12), (46.9, .1), (47.2, 1), (49.5, .6), (51, 0)])
for ch in (0, 1):
    bed[ch] += (band(N, 30, 180, .7) * .15 + band(N, 250, 900, .6) * .025) * heavy * (1 + .12 * np.sin(2 * np.pi * (.6 + .1 * ch) * t))
jet = env([(ENGINE, 0), (ENGINE + .9, 1), (24.9, .8), (25.2, .12), (31.9, .12), (32.1, 1), (35.9, .9), (36.3, 0)])
jet[t < ENGINE] = 0
whine = np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, ENGINE, ENGINE + 1.6, 51], [300, 320, 1250, 1180])) / SR)
for ch in (0, 1):
    bed[ch] += jet * (band(N, 500, 3200, .4) * .09 + band(N, 80, 400) * .08 + whine * .012)

# metal clunk
def clunk(f0):
    x = tt(.7)
    ring = sum(a * np.sin(2 * np.pi * f0 * r * x + rng.random() * 6) * np.exp(-x * d) for r, a, d in ((1, 1, 14), (2.31, .6, 18), (3.87, .45, 25), (6.2, .25, 35), (.5, .9, 16)))
    return fade(ring * .5 + band(len(x), 300, 5000) * np.exp(-x * 70) * 1.2, .001)
for i, at in enumerate(RELEASE):
    put(clunk(170 + 25 * rng.random()), at, .22, .35 * (-1) ** i)
    x = tt(.8); put(fade(band(len(x), 400, 3000) * np.sin(np.pi * x / .8) ** 2), at + .08, .05, .35 * (-1) ** i)
put(clunk(130), DROP, .42)

# engine start: igniter ticks, thump, rising roar
for k in range(4): put(clunk(900), ENGINE - .42 + k * .09, .06)
x = tt(1.7)
put(fade(band(len(x), 120, 2600) * (1 - np.exp(-x * 9)) * np.exp(-x * 1.1), r=.3), ENGINE, .42)
put(fade(np.sin(2 * np.pi * 70 * x) * np.exp(-x * 5)), ENGINE, .4)

# whooshes on cuts, peaking on the cut
for i, c in enumerate(CUTS):
    x = tt(.55); e = np.where(x < .34, (x / .34) ** 3, np.exp(-(x - .34) * 16))
    put(fade((band(len(x), 500, 4500) * .8 + band(len(x), 100, 500) * .6) * e), c - .34, .17, .25 * (-1) ** i)

def boom(size=1.0, dur=3.2):
    x = tt(dur)
    sub = np.sin(2 * np.pi * np.cumsum(28 + 70 * np.exp(-x * 9)) / SR) * np.exp(-x * 2.4)
    body = band(len(x), 25, 420, .6) * np.exp(-x * 2.0) * 1.5
    crack = band(len(x), 800, 7000) * np.exp(-x * 26) * .9
    debris = band(len(x), 700, 4000) * np.exp(-x * 1.7) * (rng.random(len(x)) > .992) * 2.5
    out = np.tanh((sub * 1.3 + body + crack + debris * .35) * 1.6 * size)
    return fade(out, .001, .4)
for i, at in enumerate(PLANT):
    put(boom(1.0), at, .62, (-.3, .35, .15, -.1, 0)[i])
for i, at in enumerate(EXCHANGE):
    put(boom(.9), at, .66, (-.3, .25, .4)[i])
# mast: groan and impact
x = tt(1.25)
groan = np.sin(2 * np.pi * np.cumsum(190 - 80 * x + 25 * np.sin(2 * np.pi * 7 * x)) / SR) * (x / 1.25)
put(fade(np.tanh(groan * 3) * .5 + band(len(x), 600, 2500) * (x / 1.25) ** 2 * .4, .05, .05), TOPPLE, .12, .3)
put(clunk(95), TOPPLE + 1.25, .6, -.2); put(boom(.5, .9), TOPPLE + 1.25, .3, -.2)
# chart strikes: muffled thumps and a tick
for i, at in enumerate(STRIKES):
    put(boom(.6, .7), at, .2, (i % 3 - 1) * .4); put(clunk(700), at, .06)
# globe counter ticks and text accents
for k in range(1, 15): put(clunk(1500), 4.4 + 4.6 * k / 14, .025)

bed *= env([(0, 0), (.15, 1), (50.1, 1), (51, 0)])

# voice, with the bed ducked underneath
voice = np.zeros(N)
if len(sys.argv) > 3:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[2], '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    take = np.frombuffer(raw, np.float32).astype(float)
    take = take / (np.abs(take).max() + 1e-9)
    last = 0
    for a, b, at in json.load(open(sys.argv[3])):
        seg = fade(take[int(a * SR):int(b * SR)].copy(), .01, .04); i = int(at * SR)
        if at < last - .02: print(f'warning: voice line at {at:.2f}s overlaps the previous one by {last - at:.2f}s')
        if i + len(seg) > N: print(f'warning: voice line at {at:.2f}s runs past the end')
        voice[i:i + len(seg)] += seg[:N - i]; last = at + len(seg) / SR
    gate = (np.abs(voice) > .02).astype(float)
    w = int(.35 * SR); c = np.cumsum(np.concatenate([np.zeros(w), gate, np.zeros(w)]))
    near = np.minimum(1, (c[2 * w:2 * w + N] - c[:N]) / (w * .25))
    k = int(.12 * SR); near = np.convolve(near, np.ones(k) / k, 'same')
    bed *= 1 - .62 * near

mix = bed * .9 + voice * .72
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= .93 / max(.93, np.abs(mix).max())
with wave.open(sys.argv[1], 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((mix.T * 32767).astype('<i2').tobytes())
print('peak', np.abs(mix).max().round(3))
