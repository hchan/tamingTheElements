---
status: done
added: 2026-12-01
sim: no
size: S
---

# e2e-durations.json is stale after a spec moved

## Problem

tools/ci/e2e-durations.json has no entry for tests/e2e/cc-dr-chip-shot.spec.ts, and still counts headless-fixed-tick-shots at 2 tests / 20 s after the daze test moved out of it.

## Proposed fix

Either refresh the file from the next nightly (tools/ci/e2e-durations.ts), or make the tier planner tolerate a missing entry: use a default duration and print a warning instead of failing. Never raise the missing-spec limit in tests/repo/touched-specs.test.ts.

## Test

Planner test: a spec with no entry gets the default duration and a warning; after a refresh the json has the new spec and the corrected headless-fixed-tick-shots count.
