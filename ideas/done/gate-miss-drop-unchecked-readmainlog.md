---
status: done
added: 2026-12-02
sim: no
size: S
---

# gate-miss: drop the unchecked readMainLog export

## Problem

`readMainLog` (tools/ci/gate-miss.ts) returns `[]` on a git failure, so a failure reads as zero missed slots. No production caller is left, but the function is still exported, so the next caller can bring the silent zero back.

## Proposed fix

Remove `readMainLog`. Update tests/repo/gate-miss-agree.test.ts to test only `readMainLogChecked`. Add a repo guard test: no file under tools/ names `readMainLog` as a whole word (not `readMainLogChecked`), and gate-miss.ts does not export it.

## Test

The guard fails on main, where `readMainLog` is still exported. Also run with a planted fixture import to show the scan detects it.
