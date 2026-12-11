---
status: done
added: 2026-12-08
sim: no
size: XS
---

# Touch and pose constants exported for tests

Export MIN_KEY_HOLD_MS (touch-controls.ts) and SPAWN_FROM / SPAWN_ALPHA_FLOOR (pose-projectiles.ts); their tests import them instead of hardcoding 100, 0.6 and 0.55. Behaviour unchanged.
