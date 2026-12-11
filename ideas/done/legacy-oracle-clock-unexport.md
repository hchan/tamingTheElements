---
status: done
sim: no
size: S
added: 2026-12-08
---

# Unexport file-local constants (oracle, fake-clock, first-run-hint, touch-controls)

`ORACLE_ROOT` (src/testing/legacy/oracle.ts), `FRAME_MS` (src/testing/legacy/fake-clock.ts), `COMPACT_BELOW` (src/game/app/first-run-hint.ts) and `TOUCH_DIGIT` (src/game/app/touch-controls.ts) are exported but used only in their own files. Drop `export` from each (ORACLE_WAR stays exported) and note at COMPACT_BELOW that it matches the max-height 800px media query checked by tests/repo/first-run-hint-css.test.ts.
