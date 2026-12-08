---
status: done
priority: low
added: 2026-12-08
---

# pairingWindow and scaleAmount non-finite inputs

`pairingWindow(NaN)` returns NaN so `canPair` is always false; `scaleAmount` lets NaN/Infinity through its `amount <= 0` guard.
Treat a non-finite wait as 0 and return 0 for a non-finite amount. Files: src/game/app/hidden-mmr.ts, src/game/app/mode-scaling.ts and their tests.
