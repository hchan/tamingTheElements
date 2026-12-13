---
status: done
added: 2026-12-13
priority: medium
---
# idea-claim lock leak

`claimIdea` took the mkdir lock and then ran unguarded mkdir/rename/read/write steps; a throw left `lockDir/<slug>` behind and every later claim returned 11. Fixed: the steps are wrapped, a moved file is put back, the lock is removed and the error rethrown.
