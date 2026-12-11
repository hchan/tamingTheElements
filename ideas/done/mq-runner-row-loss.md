---
status: done
added: 2026-12-11
priority: high
---

# mq-runner loses queue rows appended during a merge

Measured 2026-12-11: tools/ci/mq-runner.ts read the queue into `lines` at the top of each pass, ran merge-queue (minutes), then `drop()` rewrote the queue file from that stale snapshot minus the finished row. A row appended meanwhile by mq-add.sh (`printf >> mq.queue`) vanished with no log line. Seen twice (a Stone Shell row); it only merged after being re-added while the runner was idle.

Fix (WP mq-runner-row-loss): `drop()` now rereads the queue file and removes only the finished row via the pure `removeRow(currentRaw, line)` in tools/ci/mq-runner-pure.ts. Test in tests/repo/mq-runner.test.ts (rows appended after the snapshot survive). The top-of-pass dedupe rewrite keeps its tiny read-write window (no merge in between), left as is.
