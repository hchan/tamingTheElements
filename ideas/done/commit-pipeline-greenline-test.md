---
status: done
added: 2026-12-02
---

# Unit-test greenLine in tools/ci/commit-pipeline.ts (a wrong green is a silent red)

## Problem
`greenLine` builds the "newest PC green" footer of `pnpm pipeline:table` that tells the owner whether the PC gate is green and fresh. It is only reached through one stale and one fresh case in `tests/repo/commit-pipeline.test.ts`, via `tableText`; it is not tested directly, and nothing pins that red, not-run, cancelled, Mac-only or future-dated verdicts never produce a green footer, or that a stale green is labelled STALE. A regression there would show green while the gate is red, with no failing test.

## Proposed fix
Test `greenLine` directly and through `pipelineFrom` (feeding `newestGreen`): null prints "none" and STALE (never "fresh"); a ledger of only red, not-run, cancelled-stage or Mac-ok runs gives no green; a newer red never replaces the older green's sha (the line names the older green with its age); 6 h and older is STALE, under 6 h fresh; unknown behind prints `?`. No bug found. Two observations, not changed: at exactly 6 h the label reads "STALE >6h" although the test is `>=` (stricter, safe, pinned as behaviour); the ledger counts `gate-fast` passes as "PC green", which may overstate a full-gate green.

## Test
`tests/repo/commit-pipeline.test.ts`, new `describe('greenLine')`. Mutation check: make `greenLine(null)` return a fresh line, or `newestGreen` accept `verdict !== 'ok'`, and see failures.
