---
status: done
added: 2026-12-02
---

# Fix tests/repo reds on main (repo-reds-0805-b)

## Problem

Three tests/repo files reported red: touched-specs.test.ts (e2e-durations.json orphans, canonical form, per-spec count), bake-source-pin.test.ts:20 (baker source changed without BAKE_VERSION bump), nightly-push-stale.test.ts:31 (wording regex).

## Proposed fix

Run each alone on main; fix the real cause of each failing one (regenerate durations, bump BAKE_VERSION or pin, update test regex if the wording change was deliberate).

## Test

The three test files pass.
