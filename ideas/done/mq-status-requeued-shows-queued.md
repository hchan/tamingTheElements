---
status: done
added: 2026-12-08
sim: no
size: S
priority: medium
---

# merge:queue --status: re-queued branch shows queued

`statusReport` reports a stale earlier rc (for example rc=4) while the branch waits in `mq.queue` again.
When the branch is queued, return EXIT_STATUS_QUEUED and name the previous result in the text.
