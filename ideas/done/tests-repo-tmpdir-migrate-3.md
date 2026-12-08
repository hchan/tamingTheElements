---
status: done
added: 2026-12-02
sim: no
size: S
---

# tests/repo tmpdir migration, slice 3

## Problem

Ten tests in tests/repo still call os.tmpdir() (gpu-client-reply-token, idea-claim, infra-failure, nightly-fix-state-pure, nightly-precheck-pure, pc-gate-load-skip, pc-gate-regate-priority, pc-gate-unreachable, pc-gate-never-cancel-running, pc-gate-early-alarm). Repo rule: no /tmp.

## Proposed fix

Use the scratchRoot() pattern (fixtures under the ignored .scratch/), add cleanup, and remove each file from LEGACY_TMPDIR_USERS in no-tmpdir-in-tests.test.ts.

## Test

The 10 files plus no-tmpdir-in-tests.test.ts pass; .scratch holds no leftover fixtures.
