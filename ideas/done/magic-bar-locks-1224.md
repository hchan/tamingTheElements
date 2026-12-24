---
status: done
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

## Outcome

With magic on, the Cleanse box counts the magic lock (100 ticks) on the game clock and the Element sweep uses the spell's lock;
with magic off both are unchanged. The partner Cleanse keeps 500 ticks, as the sim does. Tests:
`src/game/hud/cleanse-clock-magic.test.ts` and `src/core/sim/view-magic-locks.test.ts`. The blocked-by note did not apply: this
reads the runtime `withMagic` flag. `action-bar-view.ts` also changed (one line, passes the cooldown length to the sweep). No
real-game screenshot yet; it is owed by the magic go-live proof.
