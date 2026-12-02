#!/usr/bin/env python3
"""Voix off gratuite et locale (Piper) + minutage des scènes.

Usage : tts.py <story.json> <build_dir> <voices_dir>
Sortie : build_dir/voice.wav et build_dir/timeline.json
"""
import json, subprocess, sys, wave, re
from pathlib import Path

LEAD_IN = 0.35   # silence avant la phrase dans chaque scène
TAIL = 0.55      # respiration après la phrase
SR = 44100


def run(cmd, **kw):
    subprocess.run(cmd, check=True, **kw)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def word_timings(text, start, dur):
    """Estime le moment où chaque mot est prononcé : proportionnel au nombre de
    lettres, avec un temps de pause pour la ponctuation. Suffisant pour des
    sous-titres mot par mot sans modèle de reconnaissance vocale."""
    words = text.split()
    weights = []
    for w in words:
        wgt = len(re.sub(r"[^\wÀ-ÿ]", "", w)) + 2
        if re.search(r"[.!?…]$", w): wgt += 7
        elif re.search(r"[,;:]$", w): wgt += 4
        weights.append(wgt)
    total = sum(weights)
    t, res = start, []
    for w, wgt in zip(words, weights):
        res.append({"w": w, "t": round(t, 3)})
        t += dur * wgt / total
    return res


def main():
    story_path, build, voices = map(Path, sys.argv[1:4])
    story = json.loads(story_path.read_text())
    build.mkdir(parents=True, exist_ok=True)
    model = voices / f"{story['voice']}.onnx"
    parts, timeline, t = [], [], 0.0
    for i, sc in enumerate(story["scenes"]):
        raw = build / f"vo_{i}_raw.wav"
        out = build / f"vo_{i}.wav"
        run([sys.executable, "-m", "piper", "-m", str(model), "--length-scale",
             str(story.get("length_scale", 1.0)), "--sentence-silence", "0.35", "-f", str(raw)],
            input=sc["narration"].encode(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        # Voix de conteur : un peu plus grave, un peu de corps, 44.1 kHz stéréo.
        # ⚠ Lire la vraie fréquence du fichier : selon la voix Piper c'est 16k, 22.05k ou 44.1k.
        # (Bug rencontré : supposer 22050 sur une voix à 44100 ralentit tout x2.)
        with wave.open(str(raw)) as w:
            rate = w.getframerate()
        run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af",
             f"asetrate={rate}*0.93,aresample={SR},atempo=1.04,"
             "equalizer=f=140:t=q:w=1:g=3,equalizer=f=3500:t=q:w=1:g=2,"
             "aecho=0.8:0.5:40:0.12,acompressor=threshold=-18dB:ratio=3",
             "-ar", str(SR), "-ac", "2", str(out)])
        speech = duration(out)
        dur = round(LEAD_IN + speech + TAIL, 3)
        timeline.append({"id": sc["id"], "draw": sc["draw"], "start": round(t, 3), "dur": dur,
                         "camera": sc.get("camera"), "shake": sc.get("shake", False),
                         "text": sc["narration"],
                         "words": word_timings(sc["narration"], round(t + LEAD_IN, 3), speech)})
        parts.append((out, t + LEAD_IN))
        t += dur
    end_card = 2.5
    total = round(t + end_card, 3)

    # Mixage : chaque phrase placée à son instant exact.
    inputs, filt = [], []
    for k, (p, at) in enumerate(parts):
        inputs += ["-i", str(p)]
        ms = int(at * 1000)
        filt.append(f"[{k}]adelay={ms}|{ms}[d{k}]")
    filt.append("".join(f"[d{k}]" for k in range(len(parts))) +
                f"amix=inputs={len(parts)}:normalize=0,apad,atrim=0:{total}[v]")
    run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", ";".join(filt),
         "-map", "[v]", "-ar", str(SR), str(build / "voice.wav")])

    (build / "timeline.json").write_text(json.dumps(
        {"title": story["title"], "subtitle": story.get("subtitle", ""),
         "end_card": story.get("end_card", ""), "total": total, "scenes": timeline},
        ensure_ascii=False, indent=1))
    print(f"voix OK : {len(parts)} scènes, {total:.1f} s")


if __name__ == "__main__":
    main()
