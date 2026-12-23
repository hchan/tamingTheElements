---
title: Rotate the arcade-charge secondary tests by UTC day
status: done
added: 2026-12-23
size: S
sim: no
class: chore
priority: high
---

tests/e2e/arcade-charge.spec.ts runs 4 tests of 16-20 s (72 s), each with its own Arcade boot. Keep the main CHARGE! test every day and rotate the
reduced-motion, touch-button and no-op-reason cases one per UTC day through a small pick helper (like victory-still-rotation.ts, placed beside the spec).

Acceptance: daily cost 2 tests instead of 4 (about 35 s saved), every case runs at least once every 3 days, green. A tests/repo unit test pins the pick.

## Outcome

tests/e2e/arcade-charge.spec.ts keeps the CHARGE! test daily and rotates reduced-motion, touch-button and no-op-reason one per UTC day (tests/e2e/arcade-charge-pick.ts, pinned by tests/repo/arcade-charge-rotation.test.ts); TTE_E2E_ARCADE_CHARGE_FULL=1 or SHOT_DIR runs all.
Measured on the PC (short lane): before 4 passed, test time 54 s (raw-20261223-151450-short-7e8912); after 2 passed 2 skipped, 20 s and 26 s (raw-20261223-152757-short-f39679, raw-20261223-153218-short-1a6b8a). Flag for the weekly rest run: TTE_E2E_ARCADE_CHARGE_FULL=1.
