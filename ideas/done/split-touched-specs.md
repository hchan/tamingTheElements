---
status: done
added: 2026-12-01
sim: no | size: small
---

# Split tools/ci/touched-specs.ts

## Problem
`tools/ci/touched-specs.ts` is 397 lines and mixes the selection logic and I/O with pure matching helpers
(glob to RegExp, grep building, spec-stem lookup, orphan detection, positive-integer parsing).

## Proposed fix
Move the pure, I/O-free helpers into `tools/ci/touched-specs-match.ts` and re-export the public ones from
`touched-specs.ts` so every importer is unchanged. No behaviour change.

## Test
`tests/repo/touched-specs-match.test.ts` covers the moved helpers and that the original still re-exports them;
the existing touched-specs tests keep passing.
