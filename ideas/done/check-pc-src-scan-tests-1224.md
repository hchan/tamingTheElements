---
status: done
priority: high
added: 2026-12-24
---

# check:pc runs the repo tests that scan src

## Problem
`vitest related` follows imports, so repo tests that read `src` from disk never ran in `check:pc`. The Board art branch passed its check and put main red on `frame-hook-shutdown.test.ts`.

## Outcome
Done 2026-12-24. `tools/ci/check-pc-scan-tests.ts` finds those tests by content (about 70 files, 11 s measured on the Mac) and `check:pc` runs them when `src`, `tests` or `ideas` changed. Pinned by `tests/repo/check-pc-scan-tests.test.ts`.
