#!/usr/bin/env python3
"""Generate a disposable two-language test and optionally check the installed repair path."""
import argparse
import csv
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from benchmark import evaluate, prepare, repair, words

VOICES = ("Eddy", "Flo", "Grandma", "Reed", "Shelley", "Sandy")
LINES = {
    "en": [
        "We moved the final screening to the smaller room.",
        "Leave the red camera case beside the door.",
        "Tomorrow we will record another scene in the old warehouse.",
        "The ticket counter opens on Friday morning.",
        "Did you hear the train behind the theater?",
        "The wind has stopped and the street is quiet.",
    ],
    "es": [
        "La función empieza después de la cena.",
        "Mañana vamos a grabar en la tienda de la esquina.",
        "¿Dónde está la cámara que usamos ayer?",
        "El sonido de la lluvia se escucha en la cocina.",
        "Las luces de la calle se apagaron a medianoche.",
        "El director pidió otra toma de la última escena.",
    ],
}


def generate(root):
    for lang, lines in LINES.items():
        folder = root / lang
        (folder / "clips").mkdir(parents=True)
        with (folder / "test.tsv").open("w", encoding="utf-8", newline="") as stream:
            writer = csv.writer(stream, delimiter="\t")
            writer.writerow(["client_id", "path", "sentence", "locale"])
            for i, (voice, line) in enumerate(zip(VOICES, lines, strict=True)):
                spanish = "Spanish (Mexico)" if i % 2 else "Spanish (Spain)"
                locale = "English (US)" if lang == "en" else spanish
                clip = folder / "clips" / f"common_voice_{lang}_{i}.mp3"
                source = folder / "voice.aiff"
                subprocess.run(["say", "-v", f"{voice} ({locale})", "-o", str(source), line],
                               check=True)
                subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(source),
                                "-ac", "1", str(clip)], check=True)
                source.unlink()
                writer.writerow([voice, clip.name, line, lang])


def positive_control(root, engine):
    # The deliberate wrong-language hypothesis never enters a benchmark score.
    clip = root / "es/clips/common_voice_es_1.mp3"
    ref = LINES["es"][1]
    files, lengths, _ = prepare([("es", clip, ref)], root, "ffmpeg")
    row = dict(lang="es", audio=files[0]["audio"], reference=ref, ms=lengths[0],
               raw="The files are ready for the screening today.")
    repair([row], root, engine)
    return dict(detected=row["newEnglish"], unresolved=row["unresolved"],
                restored=words(ref) == words(row["repaired"]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--auto-subtitle", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    with TemporaryDirectory(prefix="dw-synthetic-") as tmp:
        root = Path(tmp).resolve()
        generate(root)
        args.root, args.count, args.corpus, args.split = root, len(VOICES), "synthetic", "test"
        engine, args.auto_subtitle = args.auto_subtitle, None
        report = {"platform": evaluate(args)}
        if engine:
            args.auto_subtitle = engine
            report["auto_subtitle"] = evaluate(args)
            report["injected_error"] = positive_control(root, engine)
        print(json.dumps(report, indent=2))
        if engine and report["injected_error"] != dict(detected=True, unresolved=False, restored=True):
            raise SystemExit("The separate Spanish repair control failed. Inspect the report.")


if __name__ == "__main__":
    main()
