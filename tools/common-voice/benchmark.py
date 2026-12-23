#!/usr/bin/env python3
"""Run a deterministic English / Spanish Common Voice sample entirely on the Mac."""
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
import wave

HERE = Path(__file__).resolve().parent
LOCALES = ("en", "es")


def words(text):
    # Ignore punctuation and case, but retain lexical accents, ñ and contractions.
    text = unicodedata.normalize("NFC", text).casefold().replace("’", "'")
    return re.findall(r"[^\W_]+(?:'[^\W_]+)*", text)


def errors(ref, hyp):
    row = list(range(len(hyp) + 1))
    for i, token in enumerate(ref, 1):
        new = [i]
        for j, word in enumerate(hyp, 1):
            new.append(min(row[j] + 1, new[-1] + 1, row[j-1] + (token != word)))
        row = new
    return row[-1]


def select(root, lang, count, split):
    folder = root / lang
    table = folder / (split + ".tsv")
    clips = folder / "clips"
    if clips.is_symlink() or not clips.is_dir():
        raise ValueError(f"{lang}: expected a local clips directory")
    speakers, seen, selected = set(), set(), []
    with table.open(encoding="utf-8-sig", newline="") as stream:
        rows = csv.DictReader(stream, delimiter="\t", quoting=csv.QUOTE_NONE)
        if not {"client_id", "path", "sentence"} <= set(rows.fieldnames or []):
            raise ValueError(f"{lang}: expected Common Voice client_id, path and sentence")
        for row in rows:
            if None in row or not all(row.get(k) for k in ("client_id", "path", "sentence")):
                raise ValueError(f"{lang}: malformed TSV row {rows.line_num}")
            if row.get("locale") and row["locale"].split("-")[0].lower() != lang:
                raise ValueError(f"{lang}: mismatched locale at row {rows.line_num}")
            speaker, name = row["client_id"].strip(), row["path"]
            if not re.fullmatch(r"[\w.-]+\.mp3", name):
                raise ValueError(f"{lang}: expected a local MP3 filename at row {rows.line_num}")
            clip = clips / name
            if clip.is_symlink():
                raise ValueError(f"{lang}: clip links are not allowed")
            if not speaker or speaker in speakers or name in seen or not clip.is_file():
                continue
            if not words(row["sentence"]):
                continue
            speakers.add(speaker)
            seen.add(name)
            selected.append((lang, clip, row["sentence"]))
            if len(selected) == count:
                return selected
    raise ValueError(f"{lang}: found only {len(selected)} usable distinct speakers, requested {count}")


def score(rows):
    summary = {}
    for stage in ("raw", "repaired"):
        if stage not in rows[0]:
            continue
        edits = [errors(words(r["reference"]), words(r[stage])) for r in rows]
        total = sum(len(words(r["reference"])) for r in rows)
        summary[stage] = dict(clips=len(rows), reference_words=total, edits=sum(edits),
                              wer=round(sum(edits) / total, 6), exact=edits.count(0))
        if stage == "raw":
            before = edits
        else:
            summary["comparison"] = dict(
                improved=sum(a > b for a, b in zip(before, edits)),
                worsened=sum(a < b for a, b in zip(before, edits)),
                exact_damaged=sum(a == 0 and b != 0 for a, b in zip(before, edits)),
                changed=sum(r["raw"] != r["repaired"] for r in rows),
                unresolved=sum(r["unresolved"] for r in rows),
                flagged=sum(r["flagged"] for r in rows),
                new_english_flags=sum(r["newEnglish"] for r in rows),
                remaining_english_flags=sum(r["remainingEnglish"] for r in rows))
    return summary


def prepare(samples, scratch, ffmpeg):
    requests, durations = [], []
    digest = hashlib.sha256()
    for i, (lang, clip, text) in enumerate(samples):
        audio = scratch / f"{i}.wav"
        # Force local MP3 input. Never let the demuxer open a playlist or URL.
        subprocess.run([ffmpeg, "-nostdin", "-v", "error", "-xerror", "-protocol_whitelist",
                        "file", "-f", "mp3", "-i", str(clip), "-t", "31", "-ac", "1",
                        "-ar", "16000", "-c:a", "pcm_s16le", str(audio)], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with wave.open(str(audio), "rb") as f:
            ms = round(f.getnframes() * 1000 / f.getframerate())
        if not 100 <= ms <= 30000:
            raise ValueError(f"Sample {i+1} has invalid duration or exceeds 30 seconds")
        durations.append(ms)
        digest.update(json.dumps([lang, text, hashlib.sha256(clip.read_bytes()).hexdigest()],
                                 ensure_ascii=False).encode())
        requests.append(dict(audio=str(audio), output=str(scratch / f"{i}.json")))
    return requests, durations, digest.hexdigest()


def repair(results, scratch, auto):
    request = scratch / "guard.json"
    request.write_text(json.dumps(results))
    node = auto / "runtime/macos-arm64/bin/node"
    subprocess.run([str(node), str(HERE / "repair.mjs"), str(auto.resolve()), str(request)],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    repairs = json.loads((scratch / "repairs.json").read_text())
    for row, result in zip(results, repairs, strict=True):
        row.update(result)


def evaluate(args):
    samples = [s for lang in LOCALES for s in select(args.root, lang, args.count, args.split)]
    with tempfile.TemporaryDirectory(prefix="dw-voice-") as tmp:
        scratch = Path(tmp).resolve()
        request = scratch / "request.json"
        auto = args.auto_subtitle
        runtime = auto / "runtime/macos-arm64/bin" if auto else None
        ffmpeg = shutil.which("ffmpeg") if not auto else runtime / "ffmpeg"
        if not ffmpeg:
            raise ValueError("Install ffmpeg or specify the Auto Subtitle engine root")
        files, durations, fingerprint = prepare(samples, scratch, str(ffmpeg))
        request.write_text(json.dumps(files))
        binary = HERE / ".build/debug/speech-benchmark"
        engine = [str(binary)]
        if auto:
            engine = [str(runtime / "auto-subtitle-speech"), "transcribe"]
        subprocess.run([*engine, str(args.model.resolve()), str(request)], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        results = []
        for (lang, _, text), f, ms in zip(samples, files, durations, strict=True):
            raw = json.loads(Path(f["output"]).read_text())["text"]
            if not isinstance(raw, str):
                raise ValueError("Invalid recognizer result")
            results.append(dict(lang=lang, reference=text, raw=raw, audio=f["audio"], ms=ms))
        if auto:
            repair(results, scratch, auto)
        report = dict(schema=1, corpus=args.corpus, split=args.split, sample_sha256=fingerprint,
                    engine="Auto Subtitle + language guard" if auto else "DustWaveSpeech",
                    engine_sha256=hashlib.sha256(Path(engine[0]).read_bytes()).hexdigest(),
                    languages={lang: score([r for r in results if r["lang"] == lang])
                               for lang in LOCALES})
        if auto:
            guard = auto / "engine/language-guard.mjs"
            report["guard_sha256"] = hashlib.sha256(guard.read_bytes()).hexdigest()
        return report


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("root", type=Path, help="Directory containing en/ and es/")
    cli.add_argument("--model", type=Path, required=True, help="Verified local Parakeet v3 folder")
    cli.add_argument("--auto-subtitle", type=Path, help="Trusted installed engine-root for the app comparison")
    cli.add_argument("--count", type=int, default=25, help="Distinct speakers per language (default 25)")
    cli.add_argument("--split", choices=["test", "validated", "dev"], default="test")
    cli.add_argument("--corpus", required=True, help="Release label, e.g. cv-28 or synthetic")
    args = cli.parse_args()
    if not 1 <= args.count <= 500 or not re.fullmatch(r"[A-Za-z0-9._-]{1,64}", args.corpus):
        cli.error("Use a count of 1–500 and a short, nonidentifying corpus label")
    os.umask(0o077)
    try:
        report = evaluate(args)
    except subprocess.CalledProcessError as e:
        sys.exit(f"{Path(e.cmd[0]).name} failed ({e.returncode}). Check audio, local models and runtime.")
    except OSError as e:
        sys.exit(f"Local input, tool or scratch directory unavailable ({e.strerror})")
    except (ValueError, KeyError, csv.Error, wave.Error) as e:
        sys.exit(f"Cannot score sample: {e}")
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
