---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Weak tests, round 2

Round 1 covered clean-tree-test, playtest-recorder, frost-rim, survival-best. Round 2 replaces existence or no-throw
assertions with value assertions; each was shown to fail against a deliberately broken source, then reverted.

- `src/game/app/board-probe.test.ts`: `toBeDefined()` replaced by a narrowing throw plus checks that the attacker is on the
  moving side and the target on the other side. Broken probe (`find(() => true)`) now fails.
- `src/game/app/game-handle.test.ts`: `not.toThrow()` on the no-game, no-node path now asserts that
  `teardown.settled` is untouched. A broken path that replaces `teardown.settled` fails.
- `src/game/fx/shock-numbers.test.ts`: registry-less `publish()` now asserts the pop pool is left intact. A publish that clears
  the pool fails.

Left alone: `camera-shake.test.ts` and `stage-noise.test.ts` use `not.toThrow()` as a guard followed by value assertions.

Closed 2026-12-19: shipped in 48c7b772f
