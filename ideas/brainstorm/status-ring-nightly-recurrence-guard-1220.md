---
status: idea
added: 2026-12-20
size: S
priority: medium
---

# status-ring.spec recurrence guard (filed 2026-12-20)

`tests/e2e/status-ring.spec.ts` was red in the nightly on more than one night (tide timeouts, then the 2026-12-20 `freeze ring` predicate timeout at `status-ring.spec.ts:111`; fix 9fbcd9d77 waits for the lazy status view). A recurring spec should leave a guard, not only a patch.

- Slice: a `tests/repo` test that fails when a spec waits on a view-dependent predicate (`__TTE__` status/ring state) without first awaiting the lazy view (`waitForArena`-style helper), or a helper that status-ring and sibling specs share.
- Close this idea only after the 23:00 nightly shows `status-ring.spec.ts` green on a sha containing 9fbcd9d77.
- Files: `tests/e2e/status-ring.spec.ts`, one new `tests/repo/*.test.ts`. Tools/tests only, no sim change.
