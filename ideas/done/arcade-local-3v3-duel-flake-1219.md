---
status: done
added: 2026-12-19
priority: medium
size: S
sim: no
---

# arcade-local "Two players is a 3v3 duel" flake (arcade-local-3v3-duel-flake-1219)

Evidence: PC short-lane job raw-20261219-201643-short-ac4fd2 on sha 7cc64c8 (= main 0a47795), `tests/e2e/arcade-local.spec.ts --repeat-each 5`: 44 passed, 1 flaky, arcade-local.spec.ts:87 "Two players is a 3v3 duel", first try "Test timeout of 60000ms exceeded" (1.2m), retry passed in 32.8 s. PC load1 about 23. The other four repeats took 24-35 s.

Cause: no assertion raced; the test (six selects, FIGHT intro of 91 ticks, 300 live ticks, tag lines) simply needs 25-35 s on SwiftShader, so a loaded PC pushes it over the 60 s default. Same family as the `test.setTimeout(180_000)` / `test.slow()` fixes in the other arcade specs.

Fix: `test.slow()` on this test (spec only, no src/core).

Before run (round 1): `--grep "3v3 duel" --repeat-each 20`: 20 passed, 0 failed (PC job raw-20261219-204619-short-20b420, sha dd94801). Not reproduced at lower load; the fix is made because the 60 s timeout in the failing log is unambiguous.

After run (round 1): same command, 20 passed, 0 failed (raw-20261219-205634-short-b80a24, sha aa7c227). Proof is weak by nature (before also green); the fix is a timeout budget matching the logged 60 s timeout.
