"""Voix de la guide : lit les consignes du jeu, sur une carte graphique ou un processeur, sans service payant.

Qwen3-TTS (licence Apache 2.0). La voix est inventée une fois à partir d'une description, puis réutilisée pour
toutes les phrases, afin que ce soit toujours la même personne.
Usage : python guide.py consignes.json dossier_de_sortie
"""
import gc
import json
import pathlib
import sys
import time

import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

VOICE = (
    "Voix de femme française, jeune, chaleureuse et souriante, qui raconte une histoire à des enfants ; "
    "articulation très claire, rythme tranquille, sans accent étranger."
)
SAMPLE = "Bonjour, petit héros ! Je suis ta guide. Suis la flèche dorée, écoute bien, et tout ira pour le mieux."
LOT = 8


def load(kind: str) -> Qwen3TTSModel:
    where = "cuda:0" if torch.cuda.is_available() else "cpu"
    dtype = torch.bfloat16 if where != "cpu" else torch.float32
    return Qwen3TTSModel.from_pretrained(
        f"Qwen/Qwen3-TTS-12Hz-1.7B-{kind}", device_map=where, dtype=dtype, attn_implementation="sdpa"
    )


def main(source: str, target: str) -> None:
    lines = json.loads(pathlib.Path(source).read_text("utf8"))
    out = pathlib.Path(target)
    out.mkdir(parents=True, exist_ok=True)
    sample = out / "_voix.wav"
    if not sample.exists():
        model = load("VoiceDesign")
        waves, rate = model.generate_voice_design(text=SAMPLE, language="French", instruct=VOICE)
        sf.write(sample, waves[0], rate)
        del model
        gc.collect()
        torch.cuda.empty_cache()
    model = load("Base")
    prompt = model.create_voice_clone_prompt(ref_audio=str(sample), ref_text=SAMPLE)
    todo = [(name, text) for name, text in lines.items() if not (out / f"{name}.wav").exists()]
    for start in range(0, len(todo), LOT):
        part, begun = todo[start : start + LOT], time.time()
        texts = [text if text[-1] in ".!?" else f"{text}." for _, text in part]
        waves, rate = model.generate_voice_clone(
            text=texts, language=["French"] * len(part), voice_clone_prompt=prompt
        )
        for (name, _), wave in zip(part, waves):
            sf.write(out / f"{name}.wav", wave, rate)
        print(f"{start + len(part)}/{len(todo)} en {time.time() - begun:.0f} s", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:3])
