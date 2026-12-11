---
status: done
sim: no
size: S
added: 2026-12-08
---

# Test arenaOptions in online-quick-logic

`arenaOptions` (src/game/app/online-quick-logic.ts) has no test. Add a `describe('arenaOptions')` to online-quick-logic.test.ts: slot maps to side, matchId to match, the rest pass through by reference, exactly 9 keys.
