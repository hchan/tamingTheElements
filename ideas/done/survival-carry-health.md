---
status: done
priority: medium
sim: no
added: 2026-12-14
---

# Survival: carry each round's remaining health into the next round

files: src/game/app/arcade-versus.ts, src/game/app/survival-run.ts, their tests (one builder on arcade-versus.ts). Goal: survival-start-life landed (Roster member lifePm in permille, no SIM_VERSION bump). After a win, record the winner's hp as permille of maxHp (clamp 1..1000, floor 1) on the SurvivalRun and pass it as lifePm for the next round's roster. Also make the loss screen's Rematch start a NEW Survival run, not a normal fight. Acceptance: dom test that round 2 starts with the carried life, loss Rematch restarts at round 1; no sim file edits; players only see the word Survival.
