---
status: done
added: 2026-12-20
sim: yes (needs SIM_VERSION bump)
size: M
priority: low
---

# Daily twist that changes the sim

Goal: let a Daily Challenge twist alter the sim itself (for example a rule modifier for the day), beyond the AI level and handicap twists of daily-twist-inputs (`src/game/app/daily-twist.ts`).

Why: optional leftover of [game-modes-survival-daily-ladder](../done/game-modes-survival-daily-ladder.md). Sim-changing, so one agent at a time, with a SIM_VERSION bump, golden re-record and a stated reason; the twist must stay winnable.

- Files: src/core (rules/modifier), src/game/app/daily-twist.ts, tests.
- Player-facing names must avoid Classic, Arcade, ruleset and Capture.

## Outcome

Won't do (wrap-up 2026-12-22): optional sim-changing leftover (SIM_VERSION bump and golden re-record) for low value.
