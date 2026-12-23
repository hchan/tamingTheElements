---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---
# tour-challenges-survival: "waiting for a new ready arena" flake under nightly load

In the 2026-12-22/23 nightly, `tests/e2e/tour-challenges-survival.spec.ts` attempt 1 failed after 50 s (`fight()` waited 30 s for a new ready arena, predicate `arena !== window.__tteSeen`), and the retry passed at 58 s, adding about 108 s to the night. On the PC short lane the same spec takes 20.7 s. Check whether the first fight's `__tteSeen` marker is set before the Survival start click lands (so the first wait can never see a different arena), or raise the wait only for the nightly lane. Needs a repeat run on the full lane to reproduce.

## Outcome

Cause: load. `fight()` hard-coded a 30 s wait for the next round's arena, but each Survival round boots a new game (scene build plus sheet loads on SwiftShader), and the project's shared arena wait `ARENA_WAIT_MS` is 55 s for exactly that (the PC full lane hit 30 s about 1 run in 10, see tests/e2e/support/wait.ts). Not a missed signal: the predicate is polled and the new arena stays up, and `__tteSeen` is set only after the wait, so the first wait cannot be starved.
Fix: tests/e2e/tour-challenges-survival.spec.ts waits with `ARENA_WAIT_MS` (55 s, below the 180 s test timeout).
Runs (PC, `--repeat-each 3`): before, 3 passed, no failure, so the repro was not reached (job raw-20261223-172626-short-d9fd03, sha b5a7093); the fix rests on code reading. After: 3 passed (job raw-20261223-172845-short-465db0, sha 6fec2a1).
