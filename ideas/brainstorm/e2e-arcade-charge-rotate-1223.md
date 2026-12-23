---
title: Rotate the arcade-charge secondary tests by UTC day
status: idea
added: 2026-12-23
size: S
sim: no
class: chore
priority: high
---

tests/e2e/arcade-charge.spec.ts runs 4 tests of 16-20 s (72 s), each with its own Arcade boot. Keep the main CHARGE! test every day and rotate the
reduced-motion, touch-button and no-op-reason cases one per UTC day through a small pick helper (like victory-still-rotation.ts, placed beside the spec).

Acceptance: daily cost 2 tests instead of 4 (about 35 s saved), every case runs at least once every 3 days, green. A tests/repo unit test pins the pick.
