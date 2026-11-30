---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# mq-add refuses note-only commits on already-closed ideas

Commit a74f66de added only a note to an idea already in ideas/done/. mq-add should refuse a branch whose diff touches only files under ideas/done/ (or notes on closed ideas) unless a flag overrides it, saying which idea is closed. Files: the mq-add tool under tools/ci, its test. Test: note-only diff on a done idea is refused, a real diff is not.
