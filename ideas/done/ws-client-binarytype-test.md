---
status: done
progress: 2026-11-28 test added in src/testing/net/online-client-connect.test.ts (fails without the setting, proven)
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Test: ws client sets binaryType arraybuffer

Left over from ws-client-backend-review-fixes: add a unit test that the websocket transport sets binaryType to 'arraybuffer' before any message is handled. Files: the ws client under src/core/net or src/game/net (find with git grep binaryType), its test file. No sim change. Accept: test fails without the setting.

Done: ccdcc9d23
