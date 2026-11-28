---
status: in-progress
added: 2026-11-12
---

# Both-die draws

Source of the idea: Archon II. Both pieces can die and the fight is a draw. Decide how a double KO is scored in 2v2 tag and the round system.

## Findings (2026-11-28, scoping only, no src/core edits)

Most of this idea is already built; the open question "how a double KO is scored" has an answer in the sim.

- **Rule (docs/FUN-DESIGN.md 2.x, lines ~71, 421-433):** equal team HP or a simultaneous wipe is a draw round (`roundEnded.winner = -1`, `ko.team = -1`, no perfect) and BOTH teams score a round win. A draw that leaves both on `ROUNDS_TO_WIN` (2-2) starts one sudden-death round (10% life, 1500-tick timer); a draw there stands as a draw match (`matchEnded.winner = -1`, `survivors 0`).
- **Tests already pin it** (`src/core/sim/systems/arcade/round.test.ts`): double KO in 1v1 (l.192), timeout with equal 2v2 team HP (l.~250: 500+500 vs 0+1000 both score 1000 per team), 2-2 draw match, sudden death winner, 3-3 draw; `systems/end.test.ts` l.76 (Classic wipe, winner -1); `clash.ts` (equal elements destroy both, winner -1). Game side: a11y announcer says "draw", `arcade-setup` maps winner -1 to `draw`, Versus result screen heading "Draw", `arcade-cues` plays roundEnd for winner -1, e2e `arcade-rounds.spec.ts` covers double KO into sudden death.
- **Not found / gaps (read-only grep):** (1) no test where BOTH 2v2 teams lose their last hero on the same tick through the tag path (the 1v1 double KO and the 2v2 timeout draw are covered, the 2v2 simultaneous wipe is only described in FUN-DESIGN l.433); (2) no player-facing "Draw round" banner line was found (`round-announcer` has win/lose lines; a `winner: -1` roundEnded line was not located in the tests list I read, only the cue); (3) Archon II proper has no sudden death, but this game's rule is a deliberate, documented departure, so no design change is proposed.
- **Size:** gap (1) is a test-only addition in a src/core test file; gap (2) is a small HUD text change in `src/game/hud/round-announcer.ts` with its test. Neither changes sim state or goldens.

Follow-ups (max 2):
1. Add a 2v2 same-tick wipe draw test in round.test.ts (test only; sim unchanged unless it fails, then Opus planner).
2. Verify/add the round-announcer line for `roundEnded.winner = -1` ("Draw round. Rounds N to M.") plus its test.
