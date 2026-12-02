---
status: done
added: 2026-12-02
sim: no
size: S
---

# tests/repo tmpdir migration, slice 5

## Problem

Ten pool/redmain/process tests in tests/repo still call os.tmpdir() (pool-check-next-inflight, pool-check-sim-inference, pool-next, push-alarm-hook, pool-check, pool-claim-release-on-merge, pool-check-next-done-parity, pool-queue-depth, redmain-state, process-scenarios). Repo rule: no /tmp.

## Proposed fix

Use the scratchRoot() pattern (fixtures under the ignored .scratch/), add cleanup, and remove each file from LEGACY_TMPDIR_USERS in no-tmpdir-in-tests.test.ts.

## Test

The 10 files plus no-tmpdir-in-tests.test.ts pass; .scratch holds no leftover fixtures.
