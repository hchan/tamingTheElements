---
status: done
added: 2026-11-30
---

# Gate stamp unlink throws ENOENT (race with a concurrent gate run)

`tools/ci/gate-git.ts:82`: the gate stamp `unlink` threw ENOENT after a full gate had passed all its checks, so the gate exited 1. Probable cause: a concurrent gate run removed the stamp first. The rerun then found the stamp and exited 0 without rechecking.

Fix: tolerate ENOENT on the unlink (any other error still throws). Add a test that fails without the change (stamp already gone at unlink time must not fail the gate).
