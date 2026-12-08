---
status: done
added: 2026-12-08
sim: no
size: S
---

# Game speed setting failure paths

The try/catch in `readGameSpeed` and `writeGameSpeed` (src/game/platform/game-speed-setting.ts) has no test. Add cases: throwing getItem returns the default, throwing setItem does not throw, undefined store is fine, unknown id multiplier is 1. Test only.
