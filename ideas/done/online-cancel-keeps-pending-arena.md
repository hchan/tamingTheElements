---
status: done
added: 2026-12-13
priority: medium
---

# Online Cancel keeps the pending arena alive

`requeue` sets `dropPending` and keeps the hidden arena while the queue join is deferred (up to PLAY_AGAIN_ACK_WAIT_MS). `cancel` never called
`dropMatch()`, so the Phaser game was never destroyed and `dropPending` stayed true. Fix: `cancel` calls `dropMatch()` like `find` and `teardown`.
Test: `online-quick-relay.dom.test.ts` "online Cancel while Play again is deferred" (fails without the fix).
