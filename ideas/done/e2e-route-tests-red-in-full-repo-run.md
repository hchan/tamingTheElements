---
status: done
added: 2026-12-02
---

# e2e-route repo tests leak state in a full repo run

## Problem

A scout reported about 38 tests in tests/repo/e2e-route-routed, e2e-route-queue and
e2e-route-queue-short-default failing in a full `vitest run --project repo` in the
main checkout while passing alone (suspects: real `git config tte.remote`, inherited
TTE_E2E_* / TTE_ALLOW_MAC_E2E / CI env, shared lock/ledger files, load timing).

## Findings (2026-12-01, builder, main 4fa986fab)

Full `corepack pnpm exec vitest run --project repo` in a clean worktree, twice in a row:
`Test Files 572 passed | 1 skipped (573)`, `Tests 9569 passed | 2 expected fail | 10 skipped (9581)`,
duration about 195 s, no failures. The router changes merged the same day (PC-only
default, new ran-on line) evidently fixed it, or the reds only occur in the main
checkout (real tte.remote config, which a fresh worktree lacks). No source change made.

## Proposed fix

None needed in a worktree. If it recurs in the main checkout, make the three tests
clear TTE_* and CI env and stub the `git config tte.remote` read.

## Test

Existing tests; two green full repo runs recorded above.
