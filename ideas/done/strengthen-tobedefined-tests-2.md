---
status: done
added: 2026-12-08
sim: no
size: S
---

# Strengthen toBeDefined/toBeTruthy tests, round 2

Replace bare existence checks in up to 8 src/game and src/ui test files with the real value. Tests only.

Done: idle-aura-draw (backG/frontG are the created graphics), flow-results enemyAgent (RandomBot / ScriptedAI), training-frame-data, arcade-versus partners, input-display key (now check String), pose-shake-slots (redundant check removed). Skipped: table/loop checks and opaque objects.
