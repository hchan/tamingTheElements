---
status: idea
size: S
added: 2026-11-30
sim: no
---

# Owed rerun: terrain-chips-water --repeat-each 3

Round 1 (PC job 20261130-151736-short-3d61b3, main b98e04c, exit 0): 5 passed, 1 flaky of 6. The earlier rAF stall is gone (no 60 s timeouts). New flake: repeat 1 of the first test failed at `expect(t.stage).toBe(2)` (received 1), passed on retry. Cause: the weather cast had not changed the stage within the fixed 60 steps.

Round 2 change (this branch): after the weather cast, step up to 10 x 30 more ticks until `stage === 2`. The repeat-each 3 rerun of this change was still queued behind other PC jobs when the builder was capped at about 70 min. Not verified.

Do next: run `pnpm e2e -- tests/e2e/terrain-chips-water.spec.ts --repeat-each 3` on the PC; if 3/3 pass without a flaky line, remove the `terrain-chips-water --repeat-each 3` entry from tools/ci/owed-reruns.json (valid JSON, no trailing comma; run tests/repo/owed-reruns.test.ts) and move this idea to done.
