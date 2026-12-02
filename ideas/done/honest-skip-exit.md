---
status: done
added: 2026-12-02
---

# gate:fast skip exits non-zero; check:pc counts as a gate in builder-result

## Problem

gate:fast skipped itself in a builder worktree (no-laptop-gates) and exited 0, so a skipped check looked green. builder-result also refused `--gate check:pc`.

## Proposed fix

The skip prints `NOT VERIFIED: ...` and exits 3 (EXIT_NOT_VERIFIED). redmain-fix treats exit 3 as needs-human, not green and not red. `check:pc` is added to GATE_LABELS. merge-queue is unaffected (it runs from the main checkout, which is not a linked worktree, and in skip mode it runs no gate:fast).

## Test

tests/repo/gate-fast.test.ts (skip verdict) and tests/repo/builder-result-file.test.ts (check:pc label).
