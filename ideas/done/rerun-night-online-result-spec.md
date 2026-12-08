---
status: done
added: 2026-11-29
sim: no
size: S
---

# Rerun online-result.spec.ts (8 night reds) and classify: ours or relay-side

The 2026-11-29 night listed eight `tests/e2e/online-result.spec.ts` tests as red (agreed match, Play again, dropped socket resume, binary frames, hidden tab, opponent gone, two chat tests). They use the fake relay, so a red there is ours, not the live backend.

Do: run `corepack pnpm e2e -- tests/e2e/online-result.spec.ts` through the router, record per test pass/fail and the first error line. If red on current main, find the cause (git log since the last green, likely a recent online/lobby change), fix with a test, rerun the same spec until green, cap 3 rounds. If it passes, say so and note it was an overloaded-run flake (repeat 3 times before saying that).

Files: tests/e2e/online-result.spec.ts (read), src/game/net/ws/* only if a red needs it (no src/core).
Sim-blocked: no
Shared files: none

Progress (2026-11-29, base 3fd0e1418): `pnpm e2e -- tests/e2e/online-result.spec.ts` ran 3 times, 8/8 passed each time (run 1 PC short lane, run 2 Mac fallback because PC probe timed out, run 3 PC). No red, no code change. The night's 8 reds were an overloaded-run flake (3 repeats green before and no change since). Moved to done.
