---
status: done
added: 2026-12-01
source: scout c4 refill7b
sim: no
size: S
---
# coord:tick branch collector: a git failure is needs-look, not nothing to merge

`run()` in tools/ci/coord-tick-branches.ts turned a git failure into '' so a failed status read clean and a failed rev-list read 0 ahead. Fix: a failed call marks the branch needs-look with the failing command. Test in tests/repo/coord-tick-branches-collect.test.ts (injected runner).
