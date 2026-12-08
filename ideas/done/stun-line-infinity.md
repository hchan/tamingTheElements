---
status: done
added: 2026-12-01
---

# stunLine / castLockOf with Infinity ticks

stunSecs and stunWord now treat non-finite ticks as no stun. stunLine (src/game/hud/stun-line.ts) still tests `(bar.stunTicks ?? 0) > 0`, so Infinity prints "Stunned 0.0s: ..."; castLockOf (cast-lock.ts) tests `leftTicks > 0` and returns a lock labelled "SILENCED" with fraction 1 for Infinity. Use Number.isFinite in both guards and add tests.

## Progress

- 2026-12-01: stunLine done (Number.isFinite guard, test in src/game/hud/stun-line.test.ts, WP stun-line-infinity).
- 2026-12-01: castLockOf done (Number.isFinite guard, test in src/game/hud/cast-lock.test.ts, WP cast-lock-infinity). Both halves done.
