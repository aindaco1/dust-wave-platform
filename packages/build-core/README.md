# `@dustwave/build-core`

Allowlisted generated CSS/JavaScript minification for consumer build adapters.

## Behavior and failure semantics

`@dustwave/build-core` processes only generated CSS and JavaScript below the
explicitly allowlisted directories in a built site; the default remains
`assets`. Relative roots are bounded, traversal-safe, independently checked for
existence, and required to resolve inside the built site. The minifier skips
maps, vendor code, and HTML and writes only when output is smaller. Check mode
exits unsuccessfully when an allowed generated file can still be reduced.
Consumers retain root selection, source assets, build orchestration, budgets,
deployment, and rollback authority.

The [CLI](bin/minify-site-assets.mjs) exposes the same generated-asset boundary.

## Reference

See the [public exports](package.json), [source contracts](src/), and
[behavior tests](test/). Follow the shared
[consumer adoption guide](../../docs/consumer-adoption.md) when updating a pin.

## Offline posters

`./posters` accepts an injected Playwright launch function, trusted template HTML,
a map of public URL paths without leading slashes to approved files, render jobs,
a browser composition callback, optional layout callback, JPEG quality and a
consumer writer. Jobs run serially on one isolated page. Decode failures,
unapproved requests and font errors fail the batch. The caller owns dimensions,
art direction, file validation, cache keys and publication.
