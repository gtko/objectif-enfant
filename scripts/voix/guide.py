"""Voix de la guide : lit les consignes du jeu sur un simple processeur, sans service payant.

Kokoro-82M (licence Apache 2.0), voix française ff_siwis. Chaque phrase est relue par un second modèle ;
tant qu'il ne la comprend pas, on essaie une autre écriture ou une autre vitesse, et on garde la meilleure.

    pip install kokoro-onnx faster-whisper   # plus kokoro-v1.0.onnx et voices-v1.0.bin dans ce dossier
    python guide.py consignes.json sortie/   # écrit un .mp3 par phrase, et score.json (1 : parfaitement compris)
"""
import difflib, json, re, subprocess, sys, unicodedata
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel
from kokoro_onnx import Kokoro

VOICE, GOOD, SPEEDS = "ff_siwis", 0.94, (0.9, 0.82)
lines, out = json.loads(Path(sys.argv[1]).read_text("utf8")), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
teller, reader = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin"), WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=4)


def bare(text):
    flat = "".join(c for c in unicodedata.normalize("NFD", text.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "", flat)


def understood(text, sound, rate):
    """Part de la phrase que le second modèle retrouve, de 0 à 1."""
    padded = np.pad(sound, int(0.3 * rate))
    heard, _ = reader.transcribe(np.interp(np.arange(0, len(padded) / rate, 1 / 16000), np.arange(len(padded)) / rate, padded).astype("f4"), language="fr", beam_size=3)
    return difflib.SequenceMatcher(None, bare(text), bare("".join(s.text for s in heard))).ratio()


def say(text):
    said, best = text if re.search(r"[.!?…]$", text) else text + ".", (0, None, 0)
    for form in (said, said[:-1] + " !", said.replace(", ", " : "), "… " + said):
        for speed in SPEEDS:
            sound, rate = teller.create(form, voice=VOICE, speed=speed, lang="fr-fr")
            score = understood(text, sound, rate)
            if best[1] is None or score > best[0] + 0.02:
                best = (score, sound, rate)
            if best[0] > GOOD:
                return best
    return best


def save(name, sound, rate):
    loud = np.where(np.abs(sound) > 0.004)[0]
    kept = sound[max(0, loud[0] - int(0.06 * rate)) : loud[-1] + int(0.12 * rate)].copy()
    end = min(len(kept) // 2, int(0.03 * rate))
    kept[-end:] *= np.linspace(1, 0, end)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-af", "loudnorm=I=-17:TP=-1.5", "-ar", "44100", "-b:a", "64k", str(out / f"{name}.mp3")], input=kept.astype("f4").tobytes(), check=True)


scores = {}
for name, text in lines.items():
    score, sound, rate = say(text)
    save(name, sound, rate)
    scores[name] = round(score, 2)
    print(scores[name], text, flush=True)
(out / "score.json").write_text(json.dumps(scores, ensure_ascii=False, indent=1), "utf8")
