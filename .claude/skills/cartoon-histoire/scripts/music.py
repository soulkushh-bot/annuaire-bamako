#!/usr/bin/env python3
"""Musique d'ambiance 100 % synthétisée (aucun sample, aucun droit d'auteur).

Bourdon grave + percussions type djembé + notes pincées type kora (Karplus-Strong)
sur une gamme pentatonique. L'intensité suit les scènes (mood dans le timeline).

Usage : music.py <timeline.json> <out.wav>
"""
import json, sys, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)

# Intensité par scène : 0 calme, 1 tension, 2 bataille/triomphe
MOOD = {"crawlingChild": 0, "mockedVillage": 0, "ironRod": 1, "standsUp": 2,
        "sorcererKing": 1, "armyKirina": 2, "arrow": 2, "mansa": 1}

# Pentatonique mineure de ré, deux octaves (fréquences en Hz)
SCALE = [146.83, 174.61, 196.00, 220.00, 261.63, 293.66, 349.23, 392.00, 440.00, 523.25]


def pluck(freq, dur, bright=0.5):
    """Corde pincée Karplus-Strong : son proche de la kora."""
    n = int(SR * dur)
    period = int(SR / freq)
    buf = rng.uniform(-1, 1, period)
    out = np.empty(n)
    decay = 0.996
    for i in range(n):
        j = i % period
        out[i] = buf[j]
        buf[j] = decay * (bright * buf[j] + (1 - bright) * buf[(j + 1) % period])
    return out * np.exp(-np.linspace(0, 3, n))


def drum(kind):
    """Djembé synthétique : basse (sinus qui chute) ou claque (bruit filtré)."""
    if kind == "bass":
        n = int(SR * 0.45); t = np.arange(n) / SR
        f = 70 + 60 * np.exp(-t * 25)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    n = int(SR * 0.18); t = np.arange(n) / SR
    noise = rng.uniform(-1, 1, n)
    noise = np.convolve(noise, np.ones(4) / 4, mode="same")
    tone = np.sin(2 * np.pi * 330 * t)
    return (0.7 * noise + 0.5 * tone) * np.exp(-t * 30)


def add(track, sig, at, gain):
    i = int(at * SR)
    if i >= len(track): return
    end = min(len(track), i + len(sig))
    track[i:end] += gain * sig[: end - i]


def main():
    tl = json.load(open(sys.argv[1]))
    total = tl["total"]
    n = int(total * SR)
    L = np.zeros(n); R = np.zeros(n)
    t = np.arange(n) / SR

    # Intensité continue (lissée) en fonction du temps
    level = np.zeros(n)
    for sc in tl["scenes"]:
        a, b = int(sc["start"] * SR), int((sc["start"] + sc["dur"]) * SR)
        level[a:b] = MOOD.get(sc["draw"], 0)
    level[int(tl["scenes"][-1]["start"] * SR + tl["scenes"][-1]["dur"] * SR):] = 1
    k = int(SR * 1.5)
    level = np.convolve(level, np.ones(k) / k, mode="same")

    # 1. Bourdon : ré grave + quinte, avec un léger battement
    drone = (np.sin(2 * np.pi * 73.42 * t) + 0.6 * np.sin(2 * np.pi * 110.0 * t + 0.3)
             + 0.25 * np.sin(2 * np.pi * 146.83 * t * 1.002))
    drone *= 0.06 + 0.03 * np.sin(2 * np.pi * 0.07 * t)
    L += drone; R += drone

    # 2. Percussions : 96 BPM, motif qui se densifie avec l'intensité
    beat = 60 / 96
    bass, slap = drum("bass"), drum("slap")
    step = 0
    tt = 0.0
    while tt < total - 1:
        lv = level[min(n - 1, int(tt * SR))]
        pos = step % 8
        if pos in (0, 5): add(L, bass, tt, 0.35 + 0.15 * lv); add(R, bass, tt, 0.35 + 0.15 * lv)
        if lv > 0.4 and pos in (2, 3, 6): add(L, slap, tt, 0.10 * lv); add(R, slap, tt + 0.004, 0.12 * lv)
        if lv > 1.3 and pos in (1, 4, 7): add(R, slap, tt, 0.09); add(L, bass, tt, 0.12)
        tt += beat / 2; step += 1

    # 3. Kora : arpèges pentatoniques, phrases de 8 notes
    tt, note = 0.8, 4
    while tt < total - 1.5:
        lv = level[min(n - 1, int(tt * SR))]
        note = int(np.clip(note + rng.choice([-2, -1, 1, 1, 2]), 0, len(SCALE) - 1))
        sig = pluck(SCALE[note], 1.6, bright=0.45)
        pan = rng.uniform(0.3, 0.7)
        g = 0.16 + 0.06 * lv
        add(L, sig, tt, g * (1 - pan)); add(R, sig, tt, g * pan)
        tt += beat / (2 if lv > 0.8 else 1)

    # 4. Coup final sur la fin (révélation du titre de fin)
    end = tl["scenes"][-1]["start"] + tl["scenes"][-1]["dur"]
    add(L, drum("bass") * 1.5, end, 0.6); add(R, drum("bass") * 1.5, end, 0.6)

    # Fondus et normalisation
    fade = np.ones(n)
    fi, fo = int(SR * 1.0), int(SR * 2.0)
    fade[:fi] = np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
    st = np.stack([L * fade, R * fade], axis=1)
    st /= np.max(np.abs(st)) + 1e-9
    st = (st * 0.85 * 32767).astype(np.int16)
    with wave.open(sys.argv[2], "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(st.tobytes())
    print(f"musique OK : {total:.1f} s")


if __name__ == "__main__":
    main()
