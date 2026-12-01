---
status: done
added: 2026-11-30
size: S
sim: no
---
# builder-result: read the e2e result JSON

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
tools/ci/builder-result.ts gains --e2e-result <path>; --e2e stays as the free-text fallback. A JSON with code 1 renders 'e2e: red 1 file:line run <sha7> pc next: ...'.

## Files
tools/ci/builder-result.ts, tests/repo/builder-result-file.test.ts

## Test that fails without the change
JSON with code 1 renders the red line (the flag does not exist today).

## Acceptance
builder-result-file, cpu-fallback tests green; --e2e fallback unchanged. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After e2e-result-contract. Before builder-result-drop-fallback-label and docs-wp-implementer-gate-fast (its step 10 uses the flag); same file as the former.

## Parallel
Not parallel with builder-result-drop-fallback-label.
