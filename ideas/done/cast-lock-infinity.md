---
status: done
added: 2026-12-01
---

# castLockOf with non-finite ticks

castLockOf returns undefined for Infinity or NaN ticks (Number.isFinite guard). Test in src/game/hud/cast-lock.test.ts. Second half of stun-line-infinity.
