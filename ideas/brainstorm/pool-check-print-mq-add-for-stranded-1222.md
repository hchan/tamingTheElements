---
status: idea
added: 2026-12-22
priority: medium
size: S
sim: no
class: process
---

# pool:check prints the mq-add line for done-but-unmerged branches

`pool:check` exit 10 says "done on unmerged branch X (awaiting merge)" but never which row to queue. Print the exact `sh ~/claudetmp/mq-add.sh <branch> "Merge ... (<slug>)"` line, and flag a branch that is not in the queue file. Test in tests/repo.
