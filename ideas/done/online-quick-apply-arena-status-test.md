---
status: done
added: 2026-11-30
---

# Unit test for applyArenaStatus

`applyArenaStatus` (src/game/app/online-quick-logic.ts) has no test while its siblings peerAction, reconnectAction and errorShown do. Cover forfeit (finishForfeit, set ended, stopped), desync (set ended, report button), a non-stopping status (view.say, not stopped) and an undefined view. Test only, no source change.
