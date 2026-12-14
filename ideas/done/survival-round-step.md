---
status: done
priority: medium
added: 2026-12-14
sim: no
size: S
---

# survival-round-step

Goal: Add the pure helpers `survivalAiLevel(round)`, which maps `survivalLevel` 1-3 to 'easy', 4-7 to 'normal' and 8-10 to 'hard' (the ArcadePick levels), and `survivalAdvance(run, won)`, which returns the next `{round, wins, over}` (a win adds to round and wins, a loss sets over). Integer math only, nothing wired.

Files: src/game/app/survival-run.ts, src/game/app/survival-run.test.ts

Test: survival-run.test.ts covers the level edges at rounds 1, 15, 16, 35, 36 and 99, that a win advances, that a loss ends the run and keeps the wins, and that an advance after over does not change the run.

Acceptance: `gate:fast` is green; the existing survival-run tests are unchanged and still pass.
