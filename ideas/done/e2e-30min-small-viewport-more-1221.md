---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# e2e: move more size-independent specs to chromium-small

Follow-up to ideas/done/e2e-30min-small-viewport-1221.md. Candidates: arcade-rounds, arcade-weather, pseudo3d, status-ring, ability-fx, arcade-defence, arcade-trap. Keep only specs that do not depend on viewport size, are green at 640x360, and cut total time by at least 10%.

## Outcome (rejected, 2026-12-21)

Moved 7 size-independent specs (arcade-defence, arcade-rounds, arcade-trap, arcade-weather, pseudo3d-depth, pseudo3d-orbit, pseudo3d-rope; 23 tests) into `chromium-small`. Both runs green, PC short lane, router with TTE_E2E_SHORT_BUSY_WAIT_SEC=3600:

| run | job | sha | tests | Playwright | job end |
|---|---|---|---|---|---|
| before (chromium) | raw-20261221-190018-short-310298 | 5d6e7bb | 23 passed | 7.2 m | 438 s |
| after (chromium-small) | raw-20261221-191957-short-0f6aa5 | a236619 | 23 passed | 7.1 m | 428 s |

About 2%, under the 10% bar, so the change was reverted. These specs are step-driven or time-bound (pseudo3d-rope pulse test alone is 2.3 m), so pixel count is not the bottleneck. Logs: `.scratch/before3.log`, `.scratch/after.log`; PC results `.scratch/remote-e2e/20261221-190018-short-310298/` and the matching after-run directory. Failed attempts earlier: two exit 95 (queue-busy) jobs raw-20261221-180738-short-05538b and raw-20261221-183240-short-3d1058.
