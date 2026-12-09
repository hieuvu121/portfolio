"""Synthesises keyboard typing sounds into public/sounds/keys/.

Run:  python3 scripts/generate-key-sounds.py
Each sound is built from short noise bursts and damped "pings" (the plastic or
metal ringing of a key). No recordings are used, so there are no licence issues.
"""
import math
import random
import struct
import wave
from pathlib import Path

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "public" / "sounds" / "keys"


def burst(buf, at, amp, *, freqs=(), decay=0.004, noise=0.6, noise_decay=0.002, lowpass=0.55, seed=0):
    """Add one transient at `at` seconds: filtered noise + damped sine partials."""
    rnd = random.Random(seed)
    start = int(at * SR)
    lp = 0.0
    for i in range(int(SR * 0.08)):
        j = start + i
        if j >= len(buf):
            break
        t = i / SR
        lp += (rnd.uniform(-1, 1) - lp) * lowpass
        s = lp * math.exp(-t / noise_decay) * noise
        for k, (f, a) in enumerate(freqs):
            s += math.sin(2 * math.pi * f * t + k) * math.exp(-t / (decay / (1 + k * 0.6))) * a
        buf[j] += s * amp


def thud(buf, at, amp, freq=140, decay=0.012):
    """Low body thump (bottoming out on the desk / case)."""
    start = int(at * SR)
    for i in range(int(SR * 0.06)):
        j = start + i
        if j >= len(buf):
            break
        t = i / SR
        buf[j] += math.sin(2 * math.pi * (freq + 80 * math.exp(-t / 0.004)) * t) * math.exp(-t / decay) * amp


def save(name, buf, peak_to=0.85):
    peak = max(abs(x) for x in buf) or 1
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / f"{name}.wav"), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(x / peak * peak_to * 32767)) for x in buf))


def blank(seconds):
    return [0.0] * int(SR * seconds)


# 1. thock — deep, muted mechanical (lubed linear switch, foam-filled case)
b = blank(0.09)
burst(b, 0, 1.0, freqs=((1500, 0.6), (2400, 0.2)), decay=0.006, noise_decay=0.0025, seed=1)
thud(b, 0.002, 0.5, freq=170, decay=0.014)
save("thock", b)

# 2. clicky — sharp click-jacket switch (two crisp clicks a few ms apart)
b = blank(0.06)
burst(b, 0, 1.0, freqs=((4200, 0.5), (6100, 0.25)), decay=0.0018, noise=0.9, noise_decay=0.0008, lowpass=0.85, seed=2)
burst(b, 0.011, 0.7, freqs=((3600, 0.45),), decay=0.0015, noise=0.7, noise_decay=0.0007, lowpass=0.85, seed=3)
save("clicky", b)

# 3. typewriter — metallic strike with a ringing typebar and a desk thud
b = blank(0.16)
burst(b, 0, 1.0, freqs=((2250, 0.5), (3370, 0.35), (5020, 0.2)), decay=0.03, noise=1.0, noise_decay=0.003, lowpass=0.7, seed=4)
thud(b, 0.004, 0.7, freq=120, decay=0.02)
save("typewriter", b)

# 4. laptop — soft scissor-switch tap (quiet, short, no ring)
b = blank(0.04)
burst(b, 0, 1.0, freqs=((900, 0.25),), decay=0.0015, noise=0.8, noise_decay=0.0012, lowpass=0.4, seed=5)
save("laptop", b, peak_to=0.6)

# 5. creamy — very low, smooth "pop" (popular in custom keyboards)
b = blank(0.08)
burst(b, 0, 1.0, freqs=((720, 0.5), (1150, 0.2)), decay=0.009, noise=0.35, noise_decay=0.003, lowpass=0.3, seed=6)
thud(b, 0.001, 0.6, freq=110, decay=0.018)
save("creamy", b)

# 6. tactile — medium bump + bottom-out (brown switch)
b = blank(0.08)
burst(b, 0, 0.55, freqs=((2000, 0.4),), decay=0.002, noise=0.6, noise_decay=0.001, lowpass=0.6, seed=7)
burst(b, 0.016, 1.0, freqs=((1700, 0.5), (2700, 0.2)), decay=0.004, noise_decay=0.002, seed=8)
thud(b, 0.017, 0.35, freq=150, decay=0.01)
save("tactile", b)

print("written to", OUT)
