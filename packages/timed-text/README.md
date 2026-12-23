# `@dustwave/timed-text`

Bounded English/Spanish timed-text contracts for consumer transcript adapters.
Provider calls, model inference, storage, review, speaker identity, benchmark
approval, rendering, and publication remain consumer-owned.

## Transcription and chunking

The transcription contract accepts only bounded monotonic provider segments,
normalizes generated text as untrusted plain text, and never manufactures word
timing or speaker identity. Its large-source extension deterministically chooses
safe silence boundaries (or duration fallbacks), binds processor manifests to
immutable source/output evidence, and merges source-relative segment timing with
conservative overlap removal. It still never manufactures word timing or
speaker identity.

## Alignment evidence

The alignment extension deterministically projects reviewed
cues to stable lexical word IDs and verifies exact runner identity, canonical
result digests, explained omissions, cue/source timing, provenance, and
resource evidence. It validates candidate evidence but cannot declare an
adapter launch-ready; Podcast retains the bilingual human benchmark gate.

## Recognition confidence

The [confidence entry](src/confidence.d.ts) compiles local recognition-token
scores into cue evidence using the minimum assigned spoken-token score.
Punctuation-only tokens are excluded; tokens crossing a cue boundary are
assigned to the cue with greatest overlap. Cues without assigned spoken-token
evidence receive `unavailable` and a null score. Token text is not retained in
the result. Compilation validates bounded cue/token shapes, timing, scores,
and threshold policy and throws `TypeError` for invalid input. It performs no
model inference, network request, storage operation, or editorial approval.

## Editorial grouping, dialogue, and lineage

Timed Text 0.11.2 records dialogue policy `dialogue-reflow-v2`. A one-cue
look-ahead can keep an earlier boundary so a short ending fits within the
existing bounds. Consumers persisting this identifier must retain read support
for v1 revisions; existing approved outputs must never be regrouped on load.

The editorial extensions normalize English display text, regroup timed words,
and reflow adjacent same-speaker dialogue under bounded readability policies.
They validate immutable review lineage and never rewrite dialogue, infer a
speaker, cross an acoustic speaker boundary, call a model, or access a network.

## Presentation and chapters

The presentation planner derives measured one- or two-line visual cues from
aligned words while preserving source IDs, timings, cue lineage, and speaker
boundaries. Explicit acoustic gaps may span up to the supplied recording
duration; gaps above the configured grouping threshold create a cue boundary.
Invalid gaps (negative, fractional, nonfinite, or beyond that duration) throw a
`TypeError`. Existing valid recordings within the earlier gap limit keep their
presentation results and presentation policy version.

The chapter planner divides reviewed cues into bounded topic or
question context windows, then validates caller-supplied titles against exact
cue/word anchors before formatting YouTube or Markdown chapter lists. It does
not generate titles, infer boundaries, access storage, or call a model.

## Reference

See the [public exports](package.json), [source contracts](src/), and
[behavior tests](test/). Follow the shared
[consumer adoption guide](../../docs/consumer-adoption.md) when updating a pin.

## Caption measurements

`inspectCaptions` accepts plain visible text with start and end in milliseconds.
It preserves input order, flags both sides of overlaps and reports nonmonotonic
starts, timeline overflow, grapheme counts by cue, longest line and reading rate.
It rejects nonfinite or nonpositive intervals. Line breaks count as one space.
Supply an optional media duration. Consumers strip markup and decide which
thresholds and warnings fit their language, screen and output format.

The synthetic line-expansion case uses only aggregate lengths from
[YouTube-Commons](https://huggingface.co/datasets/PleIAs/YouTube-Commons)
at revision 9addbabbfcd7409acbcd11a3b59ec2aef6da7eb0. In cctube_0.parquet,
pair transcription_language en and es by video_id, keep English character_count
at least 500 and positive Spanish counts, and sort es/en ratios. Among 21 pairs,
the median was 1.0741 and the observation at floor(0.90 × (n−1)) was 1.1340.
These are whole-transcript ratios from a small convenience sample. Use them
to stress synthetic lines only. They cannot validate translations or timings.
