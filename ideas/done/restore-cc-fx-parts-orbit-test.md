---
status: done
added: 2026-11-29
---

# Restore the deleted cc-fx-parts orbit test

sim: no | size: small | blocked-by: none

Commit f22bf5ace (made on an old base) deleted src/game/fx/cc-fx-parts.test.ts, which came from c223ce13f; the idea cc-fx-parts-orbit-test is in done but the test is not on main. Restore it with git show c223ce13f:src/game/fx/cc-fx-parts.test.ts and run it green on main (fix imports if the module moved). Plan: ~/claudetmp/plans/s-slices-8.md.

Evidence (2026-11-29): commit 492a58f96; src/game/fx/cc-fx-parts.test.ts is on main.
