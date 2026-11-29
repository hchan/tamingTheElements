---
status: idea
added: 2026-11-29
---

# mq-add optional wait until merge lands

Add an optional flag to mq-add that blocks until its queued merge lands (or fails), so a follow-up pool:check --claim does not hit exit code 13 because the earlier branch is still queued. Keep the default non-blocking and give the wait a timeout.
