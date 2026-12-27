# Development

For contributors changing shared packages or repository tooling. Follow the
[repository rules](../AGENTS.md) and preserve characterization coverage before
moving consumer code. Prefer Web Platform APIs to keep Worker packages portable.

## Setup and checks

Use patched Node.js 22.23.4+, 24.22.1+, or 26.12.1+ on those supported
major lines, matching the [workspace manifest](../package.json).
[CI](../.github/workflows/ci.yml) uses Node.js 22 and 24. From the repository root, install the locked dependencies:

```bash
npm ci
```

Run the complete check:

```bash
npm run check
```

This runs `security:secrets`, `security:audit`, then `npm test`. The unit suite
also checks manifest/lockfile consistency, the top changelog release, and every
package version in the root README. No secrets are required for these checks.

For individual checks, use `npm test`, `npm run security:secrets`, or
`npm run security:audit`. Consumer migration and release gates are separate;
see [consumer adoption](consumer-adoption.md).

## Which CI jobs run

Every pull request and push to `main` starts the Linux `changes` job. It scans
tracked files for secrets and audits the lockfile once. Keep this check required
where branch rules enforce CI. [Job selection](../scripts/ci-scope.mjs) uses the
PR merge base or the entire push, including both sides of a rename. Unknown
top-level paths, missing history, rewritten pushes and changes to CI or its
selector run the full matrix.

| Change | Additional checks |
| --- | --- |
| Workspace packages, manifests, scripts, root release docs and Node recipes | Node 22 and 24 |
| Inventory Core | Inventory expiry model plus Node tests |
| Jekyll recipe or one of its pinned packages | Jekyll build. Package changes also run Node tests |
| Native or its test script | Three FluidAudio versions |
| Desktop or its test script | Three Sparkle versions |
| Support | Desktop matrix, with the standalone Swift tests and iOS build on the first leg only |
| Qt | Qt build and tests |
| Display fixtures | Mocked Python tests in the Linux job |
| Other documentation | Security checks only |

Blood, GPUI and Drift keep their own filtered workflows. Run
`node --test scripts/ci-scope.test.mjs` after editing the routing rules.
When adding a dependency between stacks, include both the path and a test.

### Preview the checks for a branch

Fetch the target branch and run the same selector from the repository root.
Use your PR's target in place of `origin/main` if it differs.

```sh
GITHUB_EVENT_NAME=pull_request GITHUB_OUTPUT=/dev/null \
  BASE_SHA="$(git rev-parse --verify origin/main)" \
  HEAD_SHA="$(git rev-parse --verify HEAD)" \
  node scripts/ci-scope.mjs
```

The preview compares committed files. Each `true` flag adds the corresponding
checks to the Linux security checks. For a change confined to `docs/`, expect all
flags to be `false`. If the selection looks too broad, check the merge base and
look for `No reliable comparison` in the log before retrying a workflow.

## Secret audit behavior

The [secret-audit script](../scripts/scan-tracked-secrets.mjs) performs a
high-confidence scan of tracked text files, including the prefixed
Cloudflare global-key, user-token, and account-token formats. Findings report
only the file, line, and credential type; suspected secret values are never
echoed. No secrets are required for the shared checks.

Consumers with local `.dev.vars` files may inject those paths and their
test-only allowlist through `runSecretAudit`. The same primitive then verifies
ignore/tracking posture and searches exact local values in the worktree and
history without returning or partially masking the values. Consumer-specific
secret filenames and fixture policy remain in thin local adapters.

## Documentation changes

Use the [documentation index](README.md) to choose the authoritative location.
Update package behavior and failure semantics in the package README, keep
package versions in the root table synchronized with manifests, and preserve
ADRs as decision records. Check relative links after moving content and run
`npm test`, including the existing version/documentation contract checks.
