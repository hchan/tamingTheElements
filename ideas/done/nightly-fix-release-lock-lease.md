---
status: done
added: 2026-11-30
size: S
sim: no
---
# nightly-fix.ts releases the lease through releaseLock, not by deleting the mirror

This is a follow-up from the rearch-lease-system slice 2b-2b. `nightly-fix.ts` releases the lock by deleting only the `nightly-fix.lock` mirror file and leaves `nightly-fix.lease` behind. `acquireLock` works around this by dropping an orphan lease: when the mirror is gone and the lease belongs to the same pid, or when the holder is alive and the lease is more than 10 s old.

## Change
- Add `releaseLock` in tools/ci/nightly-fix-state.ts that releases both the lease and the mirror.
- Call it from nightly-fix.ts.
- Remove the orphan heuristic.

## Tests
- Acquire, then release, then acquire again succeeds with no orphan log line.
- A live holder still refuses a second acquire.

Done: 2026-12-01. `releaseLock(d)` in nightly-fix-state.ts releases the lease (token-checked) and the mirror; nightly-fix.ts uses it (both sites); the orphan-lease heuristic is removed. Test in tests/repo/nightly-lock.test.ts.
