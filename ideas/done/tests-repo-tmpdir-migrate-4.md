---
status: done
added: 2026-12-02
sim: no
size: S
---

# tests/repo tmpdir migration, slice 4

## Problem

Ten pc-gate tests in tests/repo still call os.tmpdir() (pc-gate-never-miss-two-hours, pc-gate-no-stack, pc-gate-resolve-by-sha, pc-gate-passes-on-main, pc-gate-status-corrupt, pc-gate-probe-down, pc-gate-stale, pc-gate-watchdog, pc-gate, pc-gate-run-record). Repo rule: no /tmp.

## Proposed fix

Use the scratchRoot() pattern (fixtures under the ignored .scratch/), add cleanup, and remove each file from LEGACY_TMPDIR_USERS in no-tmpdir-in-tests.test.ts.

## Test

The 10 files plus no-tmpdir-in-tests.test.ts pass; .scratch holds no leftover fixtures.
