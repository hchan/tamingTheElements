---
status: idea
priority: high
added: 2026-12-23
sim: no
size: S
blocked-by: magic-live-switch-1224
---

# magic-bar-locks-1224

Goal: (sim-dark, claim with --sim dark) Cleanse and Element timers use the magic locks (Cleanse shows 10 s today but is ready in 2 s with magic on)

Files: src/game/hud/cleanse-clock.ts, src/game/hud/action-bar.ts, src/core/sim/view.ts

Test: Cleanse reads ready after 100 ticks with magic, 500 without

Acceptance: hashes unchanged
