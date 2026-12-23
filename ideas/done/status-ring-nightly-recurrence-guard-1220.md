---
status: done
added: 2026-12-20
size: S
priority: medium
---

# status-ring.spec recurrence guard (filed 2026-12-20)

`tests/e2e/status-ring.spec.ts` was red in the nightly on more than one night (tide timeouts, then the 2026-12-20 `freeze ring` predicate timeout at `status-ring.spec.ts:111`; fix 9fbcd9d77 waits for the lazy status view). A recurring spec should leave a guard, not only a patch.

- Slice: a `tests/repo` test that fails when a spec waits on a view-dependent predicate (`__TTE__` status/ring state) without first awaiting the lazy view (`waitForArena`-style helper), or a helper that status-ring and sibling specs share.
- Close this idea only after the 23:00 nightly shows `status-ring.spec.ts` green on a sha containing 9fbcd9d77.
- Files: `tests/e2e/status-ring.spec.ts`, one new `tests/repo/*.test.ts`. Tools/tests only, no sim change.

## Outcome (slice 1, idea stays open)

- Guard: `tests/repo/e2e-status-view-wait-guard.test.ts` fails on the pre-fix status-ring spec text (no `statusFx() !== undefined` wait before the first `arena.step(`) and passes on the current spec. `status-ring-water-slow.spec.ts` reads rings without the wait and is listed as known-unguarded (ratchet); follow-up: add the wait there and drop the entry.
- Close only after the 23:00 nightly shows `status-ring.spec.ts` green on a sha containing 9fbcd9d77.

## Outcome (slice 2)

- Already landed on main before this slice started (commit 1fc646fe1, status-ring-water-slow-guard-gap-1220): `status-ring-water-slow.spec.ts` awaits the `statusFx() !== undefined` mount before each first `arena.step(` (three tests) and `KNOWN_UNGUARDED` in `tests/repo/e2e-status-view-wait-guard.test.ts` is empty. This slice made no code change; it only records that. Idea stays open until a nightly shows status-ring green.

## Close (2026-12-22)

The on-demand full e2e on 4607d32 (contains 9fbcd9d77) listed 2 failures, online-result.spec.ts:255 and arcade-defence.spec.ts:173; status-ring.spec.ts was green. Guard: tests/repo/e2e-status-view-wait-guard.test.ts.
