---
status: done
added: 2026-11-30
sim: no
size: S
---

# e2e-waitup-poll-helper

Five specs (chat-screenshot, online-lobby-live, online-p2-action-bar, online-quick, online-result) copy the same 300 ms waitUp loop. Move it to tests/e2e/support/wait-up.ts built on expect.poll with no setTimeout; drop their SLEEP_ALLOW entries in tests/repo/e2e-raw-waits.test.ts. Same builder as online-result-sleeps-to-poll.
