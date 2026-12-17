---
status: done
added: 2026-12-17
priority: low
---

# pool:check --next skips ideas whose merge is already on main

`--next` prints advisory `idea:move` hints for ideas that merged but are still in brainstorm, and lists done-on-unmerged-branch items as held. Skip an idea once its merge sha is an ancestor of main, and print the move as a single action line instead of two repeated hints.

**Acceptance:** a unit test with a merged idea prints no hint after the idea is moved to done.
