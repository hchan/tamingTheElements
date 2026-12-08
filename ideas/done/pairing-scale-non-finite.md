---
status: done
priority: low
added: 2026-12-08
---

# pairingWindow and scaleAmount non-finite inputs

`pairingWindow(NaN)` returns NaN so `canPair` is always false; `scaleAmount` lets NaN/Infinity through its `amount <= 0` guard.
Treat a non-finite wait as 0 and return 0 for a non-finite amount. Files: src/game/app/hidden-mmr.ts, src/game/app/mode-scaling.ts and their tests.

Resolution: `pairingWindow` treats any non-finite wait (NaN and Infinity) as 0, so `pairingWindow(NaN)` and `pairingWindow(Infinity)` both return `PAIR_BASE_WINDOW`, not the capped `PAIR_MAX_WINDOW`. Both are pinned in src/game/app/hidden-mmr.test.ts.
