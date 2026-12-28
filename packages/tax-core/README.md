# `@dustwave/tax-core`

Destination normalization, deterministic integer-cent manual-rate calculation,
bounded provider transport, and a vendored New Mexico starter reference for
consumer tax adapters.

## Destination and manual calculation

The root entry normalizes country, postal code, and address fields and reports
invalid destinations with `valid: false`, `destination: null`, and an error.
Manual calculation validates integer-cent amounts and rates and supports
inclusive/exclusive tax and consumer-selected shipping taxability. Invalid
calculation policy throws rather than silently selecting a rate or behavior.

## Provider transport

The provider entry contains bounded Zip-Tax and New Mexico GRT lookups plus
address, street-parser, and provider-source normalization. Provider bases
require HTTPS except for the explicit localhost allowance. Redirects are
rejected with `tax_provider_redirect`: transport uses Worker-compatible manual
redirect mode and rejects every 3xx response without forwarding credentials. Each lookup bounds the response size and keeps its deadline through the body. Consumers retain
provider choice, credentials, taxability, fallback,
retry, checkout, storage, and deployment policy.

## New Mexico starter reference

The New Mexico GRT starter entry is a vendored public reference snapshot. Its
updater requires an explicit consumer-owned output path, fetches every seed
successfully before writing, and propagates network or response failures. It
does not select a checkout provider or declare a rate authoritative; each
consumer retains provider configuration, refresh review, taxability, fallback,
and release policy.

## Reference

See the [public exports](package.json), [source contracts](src/), and
[behavior tests](test/). Follow the shared
[consumer adoption guide](../../docs/consumer-adoption.md) when updating a pin.

## US postal and open local-tax references

`address-consistency` checks known US ZIP/state combinations and suggests mailing cities without rejecting city aliases. Unknown/international destinations remain unchecked; this is not street validation. `open-us-tax` returns reviewed ZIP-level general-rate components or null for unknown, ambiguous, excluded or expired data (90 days from the upstream timestamp). It does not decide taxability, nexus or fallback.

The [state refresh and review guide](refresh/README.md) describes Monday's
build, data provenance, local validation and release procedure. Tax Core uses
both independent agency ZIP boundaries and the reviewed crosswalk in
`data/open-us-tax.json`. The state editions live in
`data/state-rates.json`. A state edition returns source
`state_agency_zip_snapshot` with the state and edition digest in `dataVersion`.
A combined rate is one breakdown item. The legacy OpenSalesTax importer remains
available for separately reviewed index migrations. Its original date, integrity
and coverage guards are unchanged. These files belong in the Worker only.

Use `bin/update-us-postal.py --output PATH` for the separate postal reference.
