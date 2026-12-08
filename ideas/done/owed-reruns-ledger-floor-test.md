---
status: done
added: 2026-11-30
---

# Owed-reruns ledger test must not assert a minimum entry count

tests/repo/owed-reruns.test.ts asserted at least 7 ledger entries and a turn-flip entry; rerun builders remove entries as they verify, so main went red when the ledger shrank to 6. The test now checks only that the committed ledger parses (required fields, status in the allowed set via parseOwed) and has no duplicate spec; the mark-done test uses a synthetic list. No seed-count constant exists in tools/ci/owed-reruns.ts.
