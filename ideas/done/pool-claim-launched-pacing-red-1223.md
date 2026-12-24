---
status: done
class: bug
priority: high
added: 2026-12-23
---

# pool-claim-launched test depends on host load (red on PC gate)

## Problem

tests/repo/pool-claim-launched.test.ts asserted exit 19 for the second claim only when it ran under 20 s after the first. Pacing reads the live host load1 and a 30 s low-load gap; a slow PC unit job (tsx start-up of the second call) crossed the gap, so the second claim exited 0 and the PC gate went red.

## Proposed fix

New `pacingLoad1` in tools/ci/pool-pacing.ts honours `TTE_POOL_LOAD1`; pool-check uses it for pacing. The test injects load 50 (strict 5 min gap) and asserts 19 unconditionally.

## Test

tests/repo/pool-claim-launched.test.ts (new `pacingLoad1` case plus the unconditional 19 assertion).

## Outcome

Fixed by the injected load seam; test: tests/repo/pool-claim-launched.test.ts.
