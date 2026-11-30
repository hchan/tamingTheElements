---
status: done
added: 2026-11-30
size: S
---

# Fix tests/repo reds on main (2026-11-30)

Reported: `known-red-ideas-exist` (done-idea link to p1-specs-flake-check.md) and `touched-specs` (smoke count 11 > 10).

## Findings

- `known-red-ideas-exist` passes on main c8b5db22b: not reproducible, nothing changed.
- `touched-specs` "has a positive smoke aggregate and a mostly complete spec list" fails at line 262: 11 specs missing from `tools/ci/e2e-durations.json` (limit 10). It is not a smoke-tier count; smoke is 12 tests and unchanged.

## Fix

Added the 11 missing specs to `tools/ci/e2e-durations.json` as ESTIMATES (test count from source, 10 s per test); the next `pnpm e2e:durations` overwrites them. Same approach as ideas/done/e2e-durations-missing-specs-test-red.md.
