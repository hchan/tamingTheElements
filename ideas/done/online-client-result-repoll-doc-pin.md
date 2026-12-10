---
status: done
priority: low
added: 2026-12-08
---

# Pin ONLINE-CLIENT.md result retry constants

docs/ONLINE-CLIENT.md quotes RETRY_MS (500 ms), RESULT_REPOLL_MS (2000 ms), RESULT_REPOLL_CAP_MS (30 000 ms) and PLAY_AGAIN_ACK_WAIT_MS (1500 ms). `tests/repo/online-client-doc-consts.test.ts` reads the values from `src/game/net/ws/transport.ts` and fails when the doc drifts.
