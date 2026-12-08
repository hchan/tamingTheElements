---
status: done
added: 2026-12-02
sim: no
size: S
---

# Re-stamp e2e-durations srcTests for online-result

## Problem
`tests/repo/touched-specs.test.ts` fails on main: `tools/ci/e2e-durations.json` records `online-result.spec.ts` with `srcTests: 8`, the spec has 9 tests since commit 3163a418e (storenotice-bottom-pin-shot).

## Proposed fix
Run `pnpm e2e:durations -- --sync-src --write` and commit only the stale counts.

## Test
`tests/repo/touched-specs.test.ts` "records each spec test( count as it is in the tree" goes green.
