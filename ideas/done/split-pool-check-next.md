---
status: done
added: 2026-12-01
---

# Split tools/ci/pool-check-next.ts

sim: no | size: S

## Problem

`tools/ci/pool-check-next.ts` is 504 lines and mixes the idea classification, blocker and claim logic with a self-contained untested-module scan (`untestedModules`, `readTsTree`, `untestedLines` and their constants). Files this size are hard to review and invite merge conflicts between pool branches.

## Proposed fix

Move the untested-module scan (about 85 lines) into the sibling `tools/ci/pool-untested.ts` and re-export it from `pool-check-next.ts`, so every public export and every importer (`pool-check.ts`, the repo tests) stays unchanged. `pool-check-next.ts` drops to about 420 lines. `tools/ci/pool-check.ts` is not edited. `pool:check --next` output must be identical before and after (apart from live claims).

## Test

`tests/repo/pool-untested.test.ts` pins the re-exports (barrel identity), the `untestedLines` cap and footer, `untestedModules` on a small file map, and `readTsTree` skipping `node_modules` and dot dirs. Failing-first: mutating `untestedLines` makes it fail. The existing `tests/repo/pool-next-untested.test.ts` keeps passing through the barrel.
