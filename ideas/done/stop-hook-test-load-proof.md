---
status: done
priority: low
added: 2026-12-08
---
# Stop-hook test: load-proof

Goal: tests/repo/stop-agent-pool-hook.test.ts failed at load about 36 (hook's `perl alarm 5` around tsx start-up).

Done (helper tests/repo/helpers/hook-root.ts, used by the test): the test now runs a copy of the hook in a fake root whose node_modules/.bin/tsx stub ignores SIGALRM (`trap '' ALRM; exec real tsx`) and pins TTE_POOL_HOOK_DEADLINE_S=3600, so a slow cold tsx start-up can no longer read as "not at cap" / "disk unknown". Solo and 24-`yes` load both passed 2 of 2 (38/38; the old file also passed at 24 loops here, so the original failure was not reproduced, the fix removes the identified mechanism). Mutation: stub `exit 1` fails 6 tests, restored.

Suggested hook change (not made, coordinator-owned): none needed; optionally let `tl` honour TTE_POOL_HOOK_CALL_S instead of the hard 5 s cap.
