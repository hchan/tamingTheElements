---
status: done
added: 2026-12-08
sim: no
size: S
---

# cc-fx-test-split

Move describe('ccParts') and describe('ccReleaseParts and ccSuppress') of cc-fx.test.ts into cc-fx-parts.test.ts with needed helpers.

Files: src/game/fx/cc-fx.test.ts, src/game/fx/cc-fx-parts.test.ts
Test: both files, tests/repo/test-file-size.test.ts
Acceptance: test count unchanged; both files under 300 lines
