---
status: done
added: 2026-12-21
size: M
priority: high
sim: yes
class: balance
---

# Hard AI spread slice C: ship candidate A2

Parent: ideas/brainstorm/hard-ai-spread.md ("Measurement 2026-12-21" section: A2 halves the Hard 1v1 spread, sd 24.3 to 12.4, and moves melee-vs-ranged from 0.91 to 0.45).

Set in src/core/agents/scripted-ai/arcade-ai-knobs.ts: `ARCADE_AI_HARD_EASE_ON = true`, `ARCADE_AI_HARD_EASED_KNOBS = [10, 9, 800, 900, 900, 6, 50, 30]`, `ARCADE_AI_HARD_EASED_FATIGUE_FLOOR_PM = 500`. Bump SIM_VERSION 171 to 172, `golden:record` (reason in the commit), `balance:record --ruleset arcade --roster full --ai-level hard`.

Test: a pin test on the A2 values that fails on old main; update arcade-ai-ease-audit-1218an.test.ts.
Acceptance: check:builder --pc-only green; the recorded Hard baseline shows 1v1 sd near 12.4.

## Outcome

Done 2026-12-21: A2 live (SIM_VERSION 172). Hard row [10, 9, 800, 900, 900, 6, 50, 30], floor 500, move-off 0. Measured Hard 1v1 win-rate sd 24.3 to 12.4 (slice B, 2x8 seeds). Arcade goldens and arcade-hard-baseline.json re-recorded. Pin: tests/repo/arcade-hard-ease-a2-pin.test.ts.
