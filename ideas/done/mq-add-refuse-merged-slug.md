---
status: done
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# mq-add refuses an already-merged slug or overlapping test files

mq-add.sh / merge:queue should refuse a branch whose slug is already merged, or whose test file overlaps another queued branch (action-bar-slot-art-test vs fix-action-bar-slot-art-typecheck overlapped).
Files: tools/ci mq-add and its test.
Test: merged slug refused, overlapping test file refused, a distinct branch accepted.

Sim: no
