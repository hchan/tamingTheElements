---
status: done
added: 2026-11-29
---

# mq-add optional wait until merge lands

Add an optional flag to mq-add that blocks until its queued merge lands (or fails), so a follow-up pool:check --claim does not hit exit code 13 because the earlier branch is still queued. Keep the default non-blocking and give the wait a timeout.

Progress (2026-11-29): shipped `--wait [--wait-min n]` (default 15 min) in tools/ci/mq-add.ts with pure poller tools/ci/mq-wait-pure.ts. With the flag the branch is appended to ~/claudetmp/mq.queue (if absent) and mq-add blocks until `mq: <branch> rc=<n>` (or the skip line, rc 3) appears in ~/claudetmp/mq-runner.log after the call started; prints that line, exits with the rc (124 on timeout, branch stays queued), releases the claim on rc 0. Default unchanged. ~/claudetmp/mq-add.sh not edited (outside repo). Tests: tests/repo/mq-add.test.ts.
