# English and Spanish speech benchmark

Use the same local sample to compare shared Parakeet recognition and Auto
Subtitle's optional language repair. The benchmark loads no customer project,
changes no model and never downloads a dataset. It runs outside the apps.

## Run a local check

From the Platform root, use macOS 15+, a Swift 6 toolchain, Python 3.10+,
FFmpeg and a verified local Parakeet TDT 0.6B v3 model. SwiftPM may need to
fetch the locked FluidAudio dependency when building. Only the synthetic test
uses macOS `say`. It expects the six voices listed in `smoke.py` with US English,
Mexican Spanish and Spanish from Spain installed.

```sh
TOOL=tools/common-voice
MODEL="$HOME/Library/Application Support/Auto Subtitle/Models/parakeet-tdt-0.6b-v3"
AUTO="/Applications/Auto Subtitle.app/Contents/Resources/engine-root"

python3 -B -m unittest discover -s "$TOOL"
swift build --package-path "$TOOL" --disable-automatic-resolution
python3 -B "$TOOL/smoke.py" --model "$MODEL" --auto-subtitle "$AUTO"
```

Omit `--auto-subtitle "$AUTO"` for the shared library alone. The optional
comparison runs the installed Apple Silicon app's bundled speech executable,
Node, FFmpeg, language guard and local Whisper model. Use a trusted installation
with both models already set up. This mode depends on the app's internal
interfaces. It fails if the model check or a requested repair fails.

The smoke test generates six clips per language in a temporary directory.
With the app option it also pairs one Spanish clip with a deliberately wrong
English transcript. The control reports detection and recovery separately.
Failure to restore the Spanish text exits nonzero. Synthetic speech is useful
for testing the pipeline. Its scores tell us little about real speakers,
accents, overlapping dialogue or intentional language changes.

## Evaluate a Common Voice release

Obtain authorized local [English](https://mozilladatacollective.com/datasets/cmxnwz1m800fr07o0djeiyo91)
and [Spanish](https://mozilladatacollective.com/datasets/cmxnwyhz400fn07o0002yfovw)
Scripted Speech data for the same release. Follow the dataset terms, including
the restrictions on identifying speakers and redistributing data. Keep the
extracted files outside the repository on a local volume. Set ROOT to the
directory containing both language folders. Each needs a UTF-8 tab-separated
table with `client_id`, `path` and `sentence` plus a `clips/` folder of MP3s.

```text
ROOT/
  en/test.tsv
  en/clips/...
  es/test.tsv
  es/clips/...
```

```sh
ROOT="/Volumes/Speech/cv-28"
python3 -B "$TOOL/benchmark.py" "$ROOT" --corpus cv-28 --model "$MODEL" > platform.json
python3 -B "$TOOL/benchmark.py" "$ROOT" --corpus cv-28 --model "$MODEL" \
  --auto-subtitle "$AUTO" > auto-subtitle.json
```

Default selection takes the first 25 available clips per language in
[validated test split](https://common-voice.github.io/common-voice-docs/en/datasets/)
order, with one per distinct client ID and no repeated filenames within a
language. `--split dev` and `--split validated` are alternatives. `--count N`
accepts 1–500 per language. An authorized partial copy is sufficient. Missing
files are skipped. Too few usable speakers, malformed rows, mismatched locales,
unsafe clip paths, decoding failures or audio outside 0.1–30 seconds stop the
run. This is a reproducible sample of available files, with no demographic
balancing. Choose a fixed sample before comparing builds.

## Read the JSON

- Compare runs with matching corpus label, split and `sample_sha256`. The digest
  covers ordered audio, locale and reference text. Keep the same model and OS
  for comparisons. Binary and guard hashes identify the code used.
- Word error rate (`wer`) is insertions, substitutions and deletions divided by
  total reference words across the language. Lower is better. Case and
  punctuation are ignored. Accents, ñ and word-internal apostrophes matter.
  `exact` counts clips with zero normalized errors.
- In app mode, `raw` and `repaired` use the same app recognizer. Each isolated
  clip is one cue with the known language. `changed` counts any text change.
  `improved` and `worsened` count clips with fewer or more edits.
  `exact_damaged` counts previously exact clips that gained errors.
- `flagged` counts clips chosen by the app for independent audio review.
  `unresolved` counts those left for review. `new_english_flags` counts Spanish
  hypotheses flagged as English when their references were clear of English
  flags. `remaining_english_flags` repeats that check after repair. These
  flags are screening signals. Use listening tests to confirm code-switching.
- The report contains aggregates and hashes. Private temporary files include
  decoded audio and transcripts and are removed on normal or handled-error exit.
  Use a nonidentifying corpus label. Keep audio, tables and reports out of Git.

The Swift target uses the shared native package and its 0.15.7 FluidAudio
baseline. The installed app keeps its own pin. This benchmark measures speech
recognition and optional repair only. Each consumer still needs its own checks
for capture, long-form context, diarization, alignment and export.
