# Form Core

Pure ESM shared by browsers and Workers. A consumer supplies supported languages,
trusted field IDs and any optional field types with their length bounds. Pass
`publishing: true` to require complete translations. `definitionIssues` returns
issue codes and an empty array on success. Always check before publication.

`localizeForm` projects a validated definition to one supported language without
routing or private metadata. `validateAnswers` returns an invalid ID list
(`unknown` for an unexpected key). Store values only when that list is empty.
Schema 1 supports bounded text, email and textarea. Schema 2 can opt into
`url`, `select`, `multi` and `checkbox`. Choices use stable IDs, never labels.
Multi-selects produce arrays in definition order. A checked box is `yes`.

Sites own templates, consent wording, authorized recipients, persistence, routes,
verification and delivery. This package performs no I/O.

### Private routing

`recipientAddress(value)` accepts a bare mailbox and returns its trimmed,
lowercase form or an empty string on failure. `normalizeRecipients(values)`
deduplicates in insertion order and returns null for invalid entries, non-arrays
or more than `recipientLimit` (five) raw items. An empty array is valid.
Validate before storing a draft or publishing. Keep addresses out of public
projections and let each consumer decide who can edit or receive notifications.
