---
status: done
added: 2026-12-13
---
# Status chip skips expired-but-unswept statuses

collectStatusChips now skips a status with expireTick <= clock, so a held Arcade clock never shows a 0s chip. Test in src/game/hud/status-icons.test.ts.
